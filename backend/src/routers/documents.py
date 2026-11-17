from fastapi import APIRouter, Depends, HTTPException, status, Request, Query
from fastapi.responses import FileResponse
from fastapi.security import HTTPAuthorizationCredentials
from pathlib import Path
import mimetypes
import re
from sqlalchemy.orm import Session
from sqlalchemy import func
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


@file_router.get("/uploads/documents/{filename}")
def download_document_file(
    filename: str,
    request: Request,
    db: Session = Depends(get_db),
):
    """Serve only DB-referenced documents. Drafts require an admin session."""
    if (
        not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,200}", filename)
        or ".." in filename
    ):
        raise HTTPException(status_code=404, detail="File not found")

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

    root = (UPLOAD_DIR / "documents").resolve()
    candidate = root / filename
    # Reject symlinks and unexpected filesystem locations.
    if candidate.is_symlink() or candidate.resolve().parent != root or not candidate.is_file():
        raise HTTPException(status_code=404, detail="File not found")
    # Count actual validated file responses, not arbitrary POST requests.
    # An interrupted transfer may still count as an attempted download.
    if published is not None:
        db.query(Document).filter(Document.id == published.id).update(
            {Document.download_count: func.coalesce(Document.download_count, 0) + 1},
            synchronize_session=False,
        )
        db.commit()

    # Force download, avoid browser sniffing and caching private student documents.
    mime_type = mimetypes.guess_type(filename)[0] or "application/octet-stream"
    return FileResponse(
        candidate,
        media_type=mime_type,
        filename=record.file_name or filename,
        content_disposition_type="attachment",
        headers={
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
        },
    )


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
    query = query.order_by(Document.order, Document.created_at.desc(), Document.id.desc())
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
