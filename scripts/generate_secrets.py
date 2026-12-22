#!/usr/bin/env python3
"""Print fresh secrets for a local .env file using only the Python standard library."""
import base64
import secrets

fernet_key = base64.urlsafe_b64encode(secrets.token_bytes(32)).decode("ascii")
print("APP_SECRET_KEY=" + secrets.token_urlsafe(48))
print("APP_FERNET_KEY=" + fernet_key)
print("POSTGRES_PASSWORD=" + secrets.token_urlsafe(32))
print("S3_SECRET_KEY=" + secrets.token_urlsafe(36))