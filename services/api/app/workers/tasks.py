from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse
import httpx
from sqlalchemy import and_, update
from sqlalchemy.orm import Session
from ..db import SessionLocal
from ..models import Asset, Generation, ProviderCredential, uid
from ..security import decrypt_secret
from ..providers.runway import RunwayDevProvider
from ..services.storage import persist_remote_media
from .celery_app import celery_app

POLL_SECONDS = 8
MAX_POLL_ATTEMPTS = 180
STALE_SUBMISSION_MINUTES = 10


def _provider(db: Session, job: Generation) -> RunwayDevProvider:
    credential = db.query(ProviderCredential).filter(
        ProviderCredential.user_id == job.user_id,
        ProviderCredential.provider == job.provider,
        ProviderCredential.enabled.is_(True),
    ).first()
    if not credential:
        raise RuntimeError("Credencial do provedor não configurada.")
    return RunwayDevProvider(decrypt_secret(credential.encrypted_secret))


@celery_app.task(name="app.workers.tasks.submit_generation", bind=True, max_retries=0)
def submit_generation(self, generation_id: str):
    """Claim a queued job once before calling a paid provider endpoint."""
    db = SessionLocal()
    try:
        now = datetime.now(timezone.utc)
        claimed = db.execute(
            update(Generation)
            .where(and_(Generation.id == generation_id, Generation.status == "queued"))
            .values(status="submitting", updated_at=now)
        )
        db.commit()
        if claimed.rowcount != 1:
            return {"status": "ignored", "reason": "job_already_claimed_or_not_queued"}

        job = db.get(Generation, generation_id)
        if not job:
            return {"status": "ignored", "reason": "job_missing"}
        try:
            provider = _provider(db, job)
            settings_json = job.settings_json or {}
            task = provider.submit(
                model=job.model,
                prompt=job.prompt,
                duration=int(settings_json["duration"]),
                resolution=settings_json["resolution"],
                aspect_ratio=settings_json["aspect_ratio"],
            )
            job.provider_task_id = task.task_id
            job.status = "processing"
            job.updated_at = datetime.now(timezone.utc)
            db.commit()
            poll_generation.apply_async(args=[generation_id, 0], countdown=POLL_SECONDS)
            return {"status": "processing", "provider_task_id": task.task_id}
        except (httpx.TimeoutException, httpx.NetworkError) as exc:
            # The request may have reached the provider even though the response did not
            # reach us. Do not blindly retry a potentially paid request.
            job.status = "submission_unknown"
            job.error_message = (
                "A conexão caiu durante o envio. O provedor pode ter recebido a solicitação; "
                "verifique o histórico da conta antes de tentar novamente. " + str(exc)
            )[:2000]
            job.updated_at = datetime.now(timezone.utc)
            db.commit()
            raise
        except Exception as exc:
            job.status = "failed"
            job.error_message = str(exc)[:2000]
            job.updated_at = datetime.now(timezone.utc)
            db.commit()
            raise
    finally:
        db.close()


@celery_app.task(name="app.workers.tasks.poll_generation")
def poll_generation(generation_id: str, attempt: int = 0):
    db = SessionLocal()
    try:
        job = db.get(Generation, generation_id)
        if not job or job.status != "processing" or not job.provider_task_id:
            return
        if attempt >= MAX_POLL_ATTEMPTS:
            job.status = "timed_out"
            job.error_message = (
                "O provedor não concluiu o trabalho dentro da janela de acompanhamento. "
                "Consulte o painel do provedor antes de tentar novamente."
            )
            job.updated_at = datetime.now(timezone.utc)
            db.commit()
            return
        try:
            provider = _provider(db, job)
            task = provider.get_task(job.provider_task_id)
        except (httpx.RequestError, RuntimeError) as exc:
            # Temporary provider failures are retried with bounded backoff.
            delay = min(POLL_SECONDS + attempt // 3, 30)
            poll_generation.apply_async(args=[generation_id, attempt + 1], countdown=delay)
            job.error_message = f"Consulta temporariamente indisponível; nova tentativa agendada. {exc}"[:1000]
            job.updated_at = datetime.now(timezone.utc)
            db.commit()
            return

        if task.status in {"succeeded", "completed"}:
            if not task.output_url:
                job.status = "failed"
                job.error_message = "O provedor concluiu o job sem fornecer uma URL de saída." 
                job.updated_at = datetime.now(timezone.utc)
                db.commit()
                return
            parsed = urlparse(task.output_url)
            ext = ".mp4" if parsed.path.lower().endswith(".mp4") else ".mp4"
            storage_key = f"users/{job.user_id}/projects/{job.project_id}/generations/{job.id}{ext}"
            try:
                size_bytes = persist_remote_media(task.output_url, storage_key)
            except Exception as exc:
                job.status = "failed"
                job.error_message = (
                    "Geração concluída no provedor, mas o arquivo não foi arquivado no storage próprio: "
                    + str(exc)
                )[:2000]
                job.updated_at = datetime.now(timezone.utc)
                db.commit()
                return
            asset = Asset(
                id=uid(),
                user_id=job.user_id,
                project_id=job.project_id,
                generation_id=job.id,
                filename=f"{job.model}-{job.id[:8]}{ext}",
                storage_key=storage_key,
                media_type="video/mp4",
                size_bytes=size_bytes,
            )
            db.add(asset)
            db.flush()
            job.status = "completed"
            job.result_url = f"/api/assets/{asset.id}/download"
            job.error_message = None
            job.updated_at = datetime.now(timezone.utc)
            db.commit()
        elif task.status in {"failed", "canceled", "cancelled"}:
            job.status = "failed" if task.status == "failed" else "canceled"
            job.error_message = task.error or "O provedor encerrou o trabalho sem entregar um vídeo."
            job.updated_at = datetime.now(timezone.utc)
            db.commit()
        else:
            poll_generation.apply_async(
                args=[generation_id, attempt + 1],
                countdown=min(POLL_SECONDS + attempt // 3, 30),
            )
    finally:
        db.close()


@celery_app.task(name="app.workers.tasks.reconcile_stale_submissions")
def reconcile_stale_submissions():
    """Surface jobs that a worker may have abandoned between provider submit and task-id save."""
    db = SessionLocal()
    try:
        cutoff = datetime.now(timezone.utc) - timedelta(minutes=STALE_SUBMISSION_MINUTES)
        result = db.execute(
            update(Generation)
            .where(and_(Generation.status == "submitting", Generation.updated_at < cutoff))
            .values(
                status="submission_unknown",
                error_message=(
                    "O worker não confirmou o ID da tarefa após iniciar o envio. "
                    "Verifique o histórico do provedor para evitar cobrança duplicada."
                ),
                updated_at=datetime.now(timezone.utc),
            )
        )
        db.commit()
        return {"reconciled": result.rowcount or 0}
    finally:
        db.close()