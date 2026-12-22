from tempfile import SpooledTemporaryFile
import boto3
import httpx
from botocore.client import Config
from ..config import settings


def s3_client():
    return boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_url,
        aws_access_key_id=settings.s3_access_key,
        aws_secret_access_key=settings.s3_secret_key,
        region_name=settings.s3_region,
        config=Config(signature_version="s3v4"),
    )


def ensure_bucket() -> None:
    client = s3_client()
    try:
        client.head_bucket(Bucket=settings.s3_bucket)
    except Exception:
        client.create_bucket(Bucket=settings.s3_bucket)


def persist_remote_media(url: str, storage_key: str, content_type: str = "video/mp4") -> int:
    ensure_bucket()
    with httpx.stream("GET", url, timeout=180, follow_redirects=True) as response:
        response.raise_for_status()
        with SpooledTemporaryFile(max_size=32 * 1024 * 1024) as buffer:
            size_bytes = 0
            for chunk in response.iter_bytes(chunk_size=1024 * 1024):
                buffer.write(chunk)
                size_bytes += len(chunk)
            buffer.seek(0)
            s3_client().upload_fileobj(buffer, settings.s3_bucket, storage_key, ExtraArgs={"ContentType": content_type})
            return size_bytes


def signed_download(storage_key: str) -> str:
    return s3_client().generate_presigned_url(
        "get_object", Params={"Bucket": settings.s3_bucket, "Key": storage_key}, ExpiresIn=900
    )


def open_stored_media(storage_key: str):
    """Return an authenticated S3 object response for same-origin downloads."""
    return s3_client().get_object(Bucket=settings.s3_bucket, Key=storage_key)