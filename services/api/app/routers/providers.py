from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..db import get_db
from ..models import User, ProviderCredential
from ..schemas import ProviderSecretIn
from ..security import get_current_user, get_current_human_user, encrypt_secret
from ..providers.registry import list_models

router = APIRouter(prefix="/providers", tags=["providers"])
PROVIDER_META = {
    "runway_dev": {"name": "Runway Dev", "auth": "API key", "state": "active_adapter"},
    "kling_direct": {"name": "Kling AI Open Platform", "auth": "API key", "state": "adapter_pending"},
    "higgsfield": {"name": "Higgsfield API", "auth": "Key ID + Key Secret", "state": "adapter_pending"},
}


@router.get("")
def providers(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    creds = {c.provider: c for c in db.query(ProviderCredential).filter(ProviderCredential.user_id == user.id).all()}
    return {
        "providers": [
            {
                **meta,
                "id": key,
                "configured": key in creds and creds[key].enabled,
                "updated_at": creds[key].updated_at.isoformat() if key in creds else None,
                "note": "Credenciais armazenadas criptografadas; acesso real é validado na primeira chamada." if key in creds else "Configure a credencial no backend.",
            }
            for key, meta in PROVIDER_META.items()
        ],
        "models": list_models(),
    }


@router.put("/{provider_id}/credentials")
def save_credentials(provider_id: str, payload: ProviderSecretIn, db: Session = Depends(get_db), user: User = Depends(get_current_human_user)):
    if provider_id not in PROVIDER_META:
        raise HTTPException(404, "Provedor não suportado.")
    if provider_id != "runway_dev":
        raise HTTPException(501, "Este adapter ainda não está operacional nesta build. O catálogo e o contrato estão definidos, mas a execução desse provedor ainda não foi habilitada.")
    credential = db.query(ProviderCredential).filter(ProviderCredential.user_id == user.id, ProviderCredential.provider == provider_id).first()
    encrypted = encrypt_secret(payload.api_key)
    if credential:
        credential.encrypted_secret = encrypted
        credential.metadata_json = {"label": payload.label or "Runway Dev"}
        credential.enabled = True
    else:
        credential = ProviderCredential(user_id=user.id, provider=provider_id, encrypted_secret=encrypted, metadata_json={"label": payload.label or "Runway Dev"})
        db.add(credential)
    db.commit()
    return {"provider": provider_id, "configured": True, "message": "Chave salva com criptografia no backend. Nenhum segredo é devolvido à interface."}


@router.delete("/{provider_id}/credentials", status_code=204)
def delete_credentials(provider_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_human_user)):
    credential = db.query(ProviderCredential).filter(ProviderCredential.user_id == user.id, ProviderCredential.provider == provider_id).first()
    if credential:
        db.delete(credential)
        db.commit()
    return None