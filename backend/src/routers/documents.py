from fastapi import APIRouter, Depends, HTTPException, status, Request, Query
from fastapi.responses import FileResponse
from fastapi.security import HTTPAuthorizationCredentials
from pathlib import Path
import logging
import mimetypes
import re
from sqlalchemy.orm import Session
from sqlalchemy import func
from sqlalchemy.exc import SQLAlchemyError
from typing import List, Optional
from src.config.database import get_db
from src.utils.audit import record_audit
from src.models.document import Document
from src.schemas.document import DocumentCreate, DocumentUpdate, DocumentResponse
from src.utils.dependencies import require_admin, get_current_user
from src.utils.permissions import has_permission
from src.routers.upload import UPLOAD_DIR
from datetime import datetime

router = APIRouter(prefix="/api/admin/documents", tags=["documents"])
file_router = APIRouter(tags=["Document downloads"])
logger = logging.getLogger(__name__)


def _verified_document_path(filename: str) -> Path:
    """Reject traversal and symlinks before sending any local document."""
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,200}", filename) or ".." in filename:
        raise HTTPException(status_code=404, detail="File not found")
    root = (UPLOAD_DIR / "documents").resolve()
    candidate = root / filename
    if candidate.is_symlink() or candidate.resolve().parent != root or not candidate.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    return candidate


def _count_download_best_effort(db: Session, document_id: int) -> None:
    """Download telemetry is optional and must not affect file availability."""
    try:
        db.query(Document).filter(Document.id == document_id).update(
            {Document.download_count: func.coalesce(Document.download_count, 0) + 1},
            synchronize_session=False,
        )
        db.commit()
    except SQLAlchemyError:
        try:
            db.rollback()
        except SQLAlchemyError:
            logger.warning("Download counter transaction could not be rolled back", exc_info=True)
        logger.warning("Unable to record download for document id=%s", document_id)


def _file_response(download_name: str | None, candidate: Path) -> FileResponse:
    # Only accept a plain string: never dereference an ORM entity after rollback.
    return FileResponse(
        candidate,
        media_type=mimetypes.guess_type(candidate.name)[0] or "application/octet-stream",
        filename=download_name or candidate.name,
        content_disposition_type="attachment",
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "no-store"},
    )




@file_router.get("/uploads/documents/{filename}")
def download_document_file(
    filename: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """Serve only DB-referenced documents. Drafts require an admin session."""
    candidate = _verified_document_path(filename)
    file_url = f"/uploads/documents/{filename}"
    references = db.query(Document).filter(
        Document.file_path.in_((file_url, file_url.lstrip("/")))
    ).order_by(Document.id).all()
    if not references:
        raise HTTPException(status_code=404, detail="File not found")
    # Once a file has a published reference, the same bytes cannot be private.
    published = next(
        (item for item in references if item.is_active and item.is_published), None
    )
    record = published or references[0]

    if published is None:
        bearer = request.headers.get("authorization", "")
        credentials = (
            HTTPAuthorizationCredentials(scheme="Bearer", credentials=bearer[7:])
            if bearer.lower().startswith("bearer ") else None
        )
        try:
            user = get_current_user(request=request, credentials=credentials, db=db)
        except HTTPException:
            raise HTTPException(status_code=404, detail="File not found") from None
        if not has_permission(user.role, "documents:manage"):
            raise HTTPException(status_code=404, detail="File not found")

    # Snapshot attributes before telemetry: rollback could expire ORM objects.
    download_name = record.file_name
    published_id = published.id if published is not None else None
    if published_id is not None:
        _count_download_best_effort(db, published_id)
    return _file_response(download_name, candidate)


@router.get("/public", response_model=List[DocumentResponse])
def list_documents_public(
    category: Optional[str] = None,
    db: Session = Depends(get_db)
):
    """Public endpoint - get all active published documents, optionally filtered by category"""
    query = db.query(Document).filter(
        Document.is_active == True,
        Document.is_published == True
    )

    if category:
        query = query.filter(Document.category == category)

    return query.order_by(Document.order, Document.created_at.desc()).all()


@router.get("/public/{document_id}/file")
def download_published_document(document_id: int, db: Session = Depends(get_db)):
    """Exact document attribution. Drafts/archives never have public ID links."""
    document = db.query(Document).filter(
        Document.id == document_id,
        Document.is_active.is_(True),
        Document.is_published.is_(True),
    ).first()
    if document is None:
        raise HTTPException(status_code=404, detail="Document not found")
    match = re.fullmatch(
        r"/?uploads/documents/([A-Za-z0-9][A-Za-z0-9_.-]{0,200})",
        document.file_path,
    )
    if not match:
        raise HTTPException(status_code=404, detail="File not found")
    candidate = _verified_document_path(match.group(1))
    download_name = document.file_name
    document_key = document.id
    _count_download_best_effort(db, document_key)
    return _file_response(download_name, candidate)


@router.get("/public/{document_id}", response_model=DocumentResponse)
def get_document_public(document_id: int, db: Session = Depends(get_db)):
    """Public endpoint - get single document by ID"""
    document = db.query(Document).filter(
        Document.id == document_id,
        Document.is_active == True,
        Document.is_published == True
    ).first()

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    return document


@router.post("/public/{document_id}/download")
def increment_download_count(document_id: int, db: Session = Depends(get_db)):
    """Legacy endpoint. Count only validated file responses, never bare clicks."""
    document = db.query(Document).filter(
        Document.id == document_id,
        Document.is_active == True,
        Document.is_published == True,
    ).first()
    if not document:
        raise HTTPException(status_code=404, detail="Document not found")
    return {"message": "Downloads are counted when files are served"}


@router.get("", response_model=List[DocumentResponse])
def list_documents(
    category: Optional[str] = None,
    search: Optional[str] = Query(None, max_length=120),
    skip: int = Query(0, ge=0),
    limit: Optional[int] = Query(None, ge=1, le=100),
    sort: str = Query("default", pattern="^(default|newest|oldest)$"),
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin list: pagination opt-in, legacy calls still return all records."""
    query = db.query(Document)
    if category:
        query = query.filter(Document.category == category)
    if search and search.strip():
        term = search.strip().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_')
        query = query.filter(Document.title.ilike(f'%{term}%', escape='\\'))
    ordering = {"default": (Document.order, Document.created_at.desc(), Document.id.desc()),
                "newest": (Document.created_at.desc(), Document.id.desc()),
                "oldest": (Document.created_at.asc(), Document.id.asc())}
    query = query.order_by(*ordering[sort])
    if skip:
        query = query.offset(skip)
    if limit is not None:
        query = query.limit(limit)
    return query.all()


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin endpoint - get single document by ID"""
    document = db.query(Document).filter(Document.id == document_id).first()

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    return document


@router.post("", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
def create_document(
    document: DocumentCreate,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin endpoint - create new document"""
    db_document = Document(**document.model_dump())
    db.add(db_document)
    db.flush()
    record_audit(db, current_user, "created", "document", db_document.id)
    db.commit()
    db.refresh(db_document)

    return db_document


@router.put("/{document_id}", response_model=DocumentResponse)
def update_document(
    document_id: int,
    document: DocumentUpdate,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin endpoint - update document"""
    db_document = db.query(Document).filter(Document.id == document_id).first()

    if not db_document:
        raise HTTPException(status_code=404, detail="Document not found")

    update_data = document.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_document, field, value)

    db_document.updated_at = datetime.utcnow()
    record_audit(db, current_user, "updated", "document", db_document.id)
    db.commit()
    db.refresh(db_document)

    return db_document


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user = Depends(require_admin)
):
    """Admin endpoint - soft delete document"""
    db_document = db.query(Document).filter(Document.id == document_id).first()

    if not db_document:
        raise HTTPException(status_code=404, detail="Document not found")

    db_document.is_active = False
    record_audit(db, current_user, "archived", "document", db_document.id)
    db.commit()

    return None
