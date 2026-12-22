import secrets
from datetime import datetime, timedelta, timezone
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError
import jwt
from cryptography.fernet import Fernet, InvalidToken
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from .config import settings
from .db import get_db
from .models import AgentToken, User, uid

password_hasher = PasswordHasher()
bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    try:
        return password_hasher.verify(hashed, password)
    except (VerifyMismatchError, VerificationError):
        return False


def create_access_token(user_id: str) -> str:
    expiry = datetime.now(timezone.utc) + timedelta(minutes=settings.access_token_expire_minutes)
    return jwt.encode({"sub": user_id, "exp": expiry}, settings.app_secret_key, algorithm="HS256")


def encrypt_secret(value: str) -> str:
    if not settings.app_fernet_key:
        raise HTTPException(503, "APP_FERNET_KEY não configurada; não é seguro armazenar chaves de provedores.")
    return Fernet(settings.app_fernet_key.encode()).encrypt(value.encode()).decode()


def decrypt_secret(value: str) -> str:
    if not settings.app_fernet_key:
        raise RuntimeError("APP_FERNET_KEY não configurada")
    try:
        return Fernet(settings.app_fernet_key.encode()).decrypt(value.encode()).decode()
    except InvalidToken as exc:
        raise RuntimeError("Não foi possível descriptografar a credencial do provedor") from exc


def new_agent_token() -> tuple[str, str]:
    token_id = uid()
    return f"lys_{token_id}_{secrets.token_urlsafe(40)}", token_id


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Autenticação necessária")
    token = credentials.credentials
    try:
        payload = jwt.decode(token, settings.app_secret_key, algorithms=["HS256"])
        user = db.get(User, payload.get("sub"))
        if user:
            return user
    except jwt.PyJWTError:
        pass
    # Agent tokens contain a non-secret row identifier, so verification is O(1)
    # rather than hashing against every token in the workspace.
    if token.startswith("lys_"):
        parts = token.split("_", 2)
        if len(parts) == 3:
            item = db.get(AgentToken, parts[1])
            if item and not item.revoked:
                try:
                    if password_hasher.verify(item.token_hash, token):
                        item.last_used_at = datetime.now(timezone.utc)
                        db.commit()
                        user = db.get(User, item.user_id)
                        if user:
                            return user
                except (VerifyMismatchError, VerificationError):
                    pass
    raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Token inválido ou expirado")


def get_current_human_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
    db: Session = Depends(get_db),
) -> User:
    """Require a browser/user JWT; personal agent tokens cannot approve or manage secrets."""
    if credentials and credentials.scheme.lower() == "bearer" and credentials.credentials.startswith("lys_"):
        raise HTTPException(403, "Esta ação exige uma sessão humana autenticada pela interface.")
    return get_current_user(credentials=credentials, db=db)