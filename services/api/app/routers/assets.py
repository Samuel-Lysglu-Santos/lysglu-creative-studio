from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import Asset, User
from ..security import get_current_user
from ..services.storage import open_stored_media

router = APIRouter(prefix="/assets", tags=["assets"])


@router.get("")
def list_assets(project_id: str | None = None, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    query = db.query(Asset).filter(Asset.user_id == user.id)
    if project_id:
        query = query.filter(Asset.project_id == project_id)
    rows = query.order_by(Asset.created_at.desc()).limit(200).all()
    return [{"id": a.id, "project_id": a.project_id, "generation_id": a.generation_id, "filename": a.filename, "media_type": a.media_type, "size_bytes": a.size_bytes, "created_at": a.created_at} for a in rows]


@router.get("/{asset_id}/download")
def download_asset(asset_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    asset = db.query(Asset).filter(Asset.id == asset_id, Asset.user_id == user.id).first()
    if not asset:
        raise HTTPException(404, "Arquivo não encontrado.")
    stored = open_stored_media(asset.storage_key)
    filename = asset.filename.replace('"', "'").replace("\r", "").replace("\n", "")
    headers = {"Content-Disposition": f'attachment; filename="{filename}"'}
    if stored.get("ContentLength") is not None:
        headers["Content-Length"] = str(stored["ContentLength"])
    return StreamingResponse(stored["Body"].iter_chunks(chunk_size=1024 * 1024), media_type=asset.media_type, headers=headers)