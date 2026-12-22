from celery import Celery
from ..config import settings

celery_app = Celery(
    "lysglu_studio",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["app.workers.tasks"],
)
celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,
    task_track_started=True,
    broker_connection_retry_on_startup=True,
    beat_schedule={
        "reconcile-stale-submissions-every-five-minutes": {
            "task": "app.workers.tasks.reconcile_stale_submissions",
            "schedule": 300.0,
        }
    },
)