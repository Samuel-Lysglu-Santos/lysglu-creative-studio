from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import User, AgentToken
from ..security import get_current_human_user, new_agent_token, password_hasher

router = APIRouter(prefix="/settings", tags=["settings"])


@router.post("/agent-token")
def create_agent_token(label: str = "Codex MCP", db: Session = Depends(get_db), user: User = Depends(get_current_human_user)):
    raw, token_id = new_agent_token()
    row = AgentToken(id=token_id, user_id=user.id, label=label[:100], token_hash=password_hasher.hash(raw))
    db.add(row)
    db.commit()
    return {"token": raw, "label": row.label, "warning": "Copie agora. O token completo não será mostrado novamente."}


@router.get("/agent-tokens")
def list_agent_tokens(db: Session = Depends(get_db), user: User = Depends(get_current_human_user)):
    rows = db.query(AgentToken).filter(AgentToken.user_id == user.id).order_by(AgentToken.created_at.desc()).all()
    return [{"id": r.id, "label": r.label, "created_at": r.created_at, "last_used_at": r.last_used_at, "revoked": r.revoked} for r in rows]


@router.delete("/agent-tokens/{token_id}", status_code=204)
def revoke_agent_token(token_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_human_user)):
    row = db.query(AgentToken).filter(AgentToken.id == token_id, AgentToken.user_id == user.id).first()
    if row:
        row.revoked = True
        db.commit()
    return None