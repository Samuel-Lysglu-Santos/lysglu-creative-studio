import hashlib
import json
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import update
from ..db import get_db
from ..models import User, Project, Scene, GenerationQuote, Generation, ProviderCredential
from ..schemas import GenerationRequest, QuoteOut, GenerationOut
from ..security import get_current_user, get_current_human_user
from ..providers.registry import resolve_model, estimate_credits
from ..workers.tasks import submit_generation

router = APIRouter(tags=["generations"])


def _canonical(payload: GenerationRequest) -> dict:
    return payload.model_dump(exclude={"quote_id"}, exclude_none=True)


def _hash(payload: dict) -> str:
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return hashlib.sha256(encoded.encode()).hexdigest()


def _get_owned_project(db: Session, user: User, project_id: str):
    project = db.query(Project).filter(Project.id == project_id, Project.user_id == user.id).first()
    if not project:
        raise HTTPException(404, "Projeto não encontrado.")
    return project


@router.post("/generations/estimate", response_model=QuoteOut)
def estimate_generation(payload: GenerationRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    _get_owned_project(db, user, payload.project_id)
    try:
        model = resolve_model(payload.provider, payload.model)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    if payload.duration < model.min_duration or payload.duration > model.max_duration:
        raise HTTPException(422, f"A duração precisa ficar entre {model.min_duration} e {model.max_duration} segundos.")
    if payload.resolution not in model.resolutions or payload.aspect_ratio not in model.ratios:
        raise HTTPException(422, "Resolução ou proporção não suportada por este modelo.")
    if payload.image_uri:
        raise HTTPException(501, "Image-to-video ainda não está habilitado neste adapter. Remova image_uri para usar text-to-video.")
    if payload.scene_id:
        scene = db.query(Scene).filter(Scene.id == payload.scene_id, Scene.project_id == payload.project_id, Scene.user_id == user.id).first()
        if not scene:
            raise HTTPException(404, "Cena não encontrada neste projeto.")
    if payload.provider != "runway_dev":
        raise HTTPException(501, "O adapter selecionado ainda não está habilitado para geração nesta versão.")
    if not db.query(ProviderCredential).filter(ProviderCredential.user_id == user.id, ProviderCredential.provider == payload.provider, ProviderCredential.enabled.is_(True)).first():
        raise HTTPException(409, "Configure a chave de API do provedor em Configurações antes de cotar uma geração.")
    credits = estimate_credits(model, payload.resolution, payload.duration)
    request_json = _canonical(payload)
    quote = GenerationQuote(
        user_id=user.id,
        project_id=payload.project_id,
        request_hash=_hash(request_json),
        request_json=request_json,
        provider=payload.provider,
        model=payload.model,
        estimated_credits=round(credits, 2),
        estimated_usd=round(credits * 0.01, 2),
        pricing_source=f"{model.pricing_source} Rate snapshot: {model.price_checked_at}.",
        is_live_quote=False,
        status="quoted",
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=10),
    )
    db.add(quote)
    db.commit()
    db.refresh(quote)
    return QuoteOut(
        quote_id=quote.id,
        provider=quote.provider,
        model=quote.model,
        estimated_credits=quote.estimated_credits,
        estimated_usd=quote.estimated_usd,
        pricing_source=quote.pricing_source,
        is_live_quote=quote.is_live_quote,
        expires_at=quote.expires_at,
    )


@router.post("/generation-quotes/{quote_id}/approve")
def approve_quote(quote_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_human_user)):
    quote = db.query(GenerationQuote).filter(GenerationQuote.id == quote_id, GenerationQuote.user_id == user.id).first()
    if not quote:
        raise HTTPException(404, "Cotação não encontrada.")
    if quote.status != "quoted":
        raise HTTPException(409, "Esta cotação já foi usada ou não está mais disponível.")
    if quote.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        quote.status = "expired"
        db.commit()
        raise HTTPException(410, "Cotação expirada. Solicite uma nova estimativa.")
    quote.status = "approved"
    db.commit()
    return {"quote_id": quote.id, "status": "approved", "message": "Aprovação humana registrada. O job ainda não foi enviado ao provedor."}


@router.post("/generations", response_model=GenerationOut, status_code=202)
def create_generation(payload: GenerationRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if not payload.quote_id:
        raise HTTPException(422, "quote_id é obrigatório. Primeiro solicite uma estimativa e aprove-a na interface.")
    _get_owned_project(db, user, payload.project_id)
    quote = db.query(GenerationQuote).filter(GenerationQuote.id == payload.quote_id, GenerationQuote.user_id == user.id).first()
    if not quote:
        raise HTTPException(404, "Cotação não encontrada.")
    if quote.status != "approved":
        raise HTTPException(409, "O usuário precisa aprovar a cotação na interface antes do envio.")
    if quote.expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        quote.status = "expired"
        db.commit()
        raise HTTPException(410, "Cotação expirada; gere uma nova.")
    request_json = _canonical(payload)
    if _hash(request_json) != quote.request_hash:
        raise HTTPException(409, "Os parâmetros foram alterados depois da aprovação. Faça uma nova cotação.")
    now = datetime.now(timezone.utc)
    # Atomic compare-and-set prevents two concurrent requests from spending one approved quote twice.
    claimed = db.execute(
        update(GenerationQuote)
        .where(
            GenerationQuote.id == quote.id,
            GenerationQuote.user_id == user.id,
            GenerationQuote.status == "approved",
            GenerationQuote.expires_at > now,
        )
        .values(status="submitted")
        .execution_options(synchronize_session=False)
    )
    if claimed.rowcount != 1:
        db.rollback()
        raise HTTPException(409, "Esta cotação já foi consumida, expirou ou perdeu a aprovação. Solicite uma nova cotação.")
    settings_json = {"duration": payload.duration, "resolution": payload.resolution, "aspect_ratio": payload.aspect_ratio}
    job = Generation(
        user_id=user.id,
        project_id=payload.project_id,
        scene_id=payload.scene_id,
        quote_id=quote.id,
        provider=payload.provider,
        model=payload.model,
        prompt=payload.prompt,
        settings_json=settings_json,
        status="queued",
    )
    db.add(job)
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(job)
    try:
        submit_generation.delay(job.id)
    except Exception as exc:
        job.status = "queue_error"
        job.error_message = f"A fila Redis/Celery não aceitou o job: {exc}"[:1000]
        db.commit()
        raise HTTPException(503, "A fila de produção está indisponível. O pedido foi registrado, mas não foi enviado ao provedor.")
    return job


@router.get("/generations/{generation_id}", response_model=GenerationOut)
def get_generation(generation_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    job = db.query(Generation).filter(Generation.id == generation_id, Generation.user_id == user.id).first()
    if not job:
        raise HTTPException(404, "Geração não encontrada.")
    return job


@router.get("/projects/{project_id}/generations", response_model=list[GenerationOut])
def list_project_generations(project_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    _get_owned_project(db, user, project_id)
    return db.query(Generation).filter(Generation.project_id == project_id, Generation.user_id == user.id).order_by(Generation.created_at.desc()).limit(100).all()