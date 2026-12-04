"""Private resume object storage.

Supabase Storage is used when a service-role key is configured. The local
filesystem fallback keeps the demo and test suite self-contained and is never
used in place of configured Supabase storage.
"""

from __future__ import annotations

import uuid
from pathlib import Path

import httpx

from ..config import settings

CONTENT_TYPES = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
SUPABASE_PREFIX = "supabase://"


class StorageError(RuntimeError):
    """Raised when a resume cannot be stored or removed safely."""


def _object_path(user_id: str, file_type: str) -> str:
    return f"{user_id}/{uuid.uuid4().hex}.{file_type}"


def _storage_url(bucket: str, object_path: str) -> str:
    base = settings.supabase_url.rstrip("/")
    return f"{base}/storage/v1/object/{bucket}/{object_path}"


def _auth_headers() -> dict[str, str]:
    return {"Authorization": f"Bearer {settings.supabase_service_role_key}"}


def store_resume_file(user_id: str, contents: bytes, file_type: str) -> str:
    """Store a resume privately and return a locator used for later deletion."""
    if settings.supabase_storage_configured:
        object_path = _object_path(user_id, file_type)
        headers = {
            **_auth_headers(),
            "Content-Type": CONTENT_TYPES.get(file_type, "application/octet-stream"),
            "x-upsert": "false",
        }
        try:
            response = httpx.post(
                _storage_url("resumes", object_path),
                content=contents,
                headers=headers,
                timeout=30,
            )
            response.raise_for_status()
        except httpx.HTTPError as exc:
            raise StorageError("Could not store the resume in Supabase Storage.") from exc
        return f"{SUPABASE_PREFIX}resumes/{object_path}"

    folder = settings.effective_storage_dir / "resumes" / user_id
    try:
        folder.mkdir(parents=True, exist_ok=True)
        path = folder / f"{uuid.uuid4().hex}.{file_type}"
        path.write_bytes(contents)
    except OSError as exc:
        raise StorageError("Could not store the resume on the server.") from exc
    return str(path)


def delete_resume_file(storage_path: str | None) -> None:
    """Remove a stored resume from Supabase Storage or the local fallback."""
    if not storage_path:
        return
    if storage_path.startswith(SUPABASE_PREFIX):
        bucket, _, object_path = storage_path.removeprefix(SUPABASE_PREFIX).partition("/")
        if not bucket or not object_path:
            raise StorageError("Stored resume location is invalid.")
        try:
            response = httpx.delete(
                _storage_url(bucket, object_path),
                headers=_auth_headers(),
                timeout=30,
            )
            if response.status_code not in {200, 204, 404}:
                response.raise_for_status()
        except httpx.HTTPError as exc:
            raise StorageError("Could not remove the resume from Supabase Storage.") from exc
        return

    try:
        Path(storage_path).unlink(missing_ok=True)
    except OSError as exc:
        raise StorageError("Could not remove the resume from the server.") from exc
