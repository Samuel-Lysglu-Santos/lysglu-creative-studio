from cryptography.fernet import Fernet
from app.config import settings
from app.security import decrypt_secret, encrypt_secret, new_agent_token


def test_provider_credentials_encrypt_and_decrypt(monkeypatch):
    monkeypatch.setattr(settings, "app_fernet_key", Fernet.generate_key().decode())
    plain = "rw_test_provider_secret_123456"
    encrypted = encrypt_secret(plain)
    assert encrypted != plain
    assert decrypt_secret(encrypted) == plain


def test_agent_token_embeds_only_a_lookup_id_and_random_secret():
    raw, token_id = new_agent_token()
    prefix, embedded_id, secret = raw.split("_", 2)
    assert prefix == "lys"
    assert embedded_id == token_id
    assert len(secret) > 30


def test_agent_personal_access_token_cannot_perform_human_only_actions(monkeypatch):
    import pytest
    from fastapi import HTTPException
    from fastapi.security import HTTPAuthorizationCredentials
    from app.security import get_current_human_user

    credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="lys_00000000-0000-0000-0000-000000000000_randomsecret")
    with pytest.raises(HTTPException) as exc:
        get_current_human_user(credentials=credentials, db=None)
    assert exc.value.status_code == 403


def test_human_session_token_passes_human_only_guard(monkeypatch):
    import jwt
    from fastapi.security import HTTPAuthorizationCredentials
    from app.models import User
    from app.security import get_current_human_user
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from app.db import Base

    secret = "test-signing-secret-with-at-least-32-characters"
    monkeypatch.setattr(settings, "app_secret_key", secret)
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    db = Session()
    user = User(email="human@example.test", password_hash="test-hash")
    db.add(user)
    db.commit()
    token = jwt.encode({"sub": user.id}, secret, algorithm="HS256")
    credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
    authenticated = get_current_human_user(credentials=credentials, db=db)
    assert authenticated.id == user.id
    db.close()
    engine.dispose()