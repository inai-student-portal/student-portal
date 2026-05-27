from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from src.config.database import get_db
from src.models.document import Document
from src.schemas.document import DocumentCreate, DocumentUpdate, DocumentResponse
from src.routers.auth import get_current_user
from datetime import datetime

router = APIRouter(prefix="/api/admin/documents", tags=["documents"])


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
    """Public endpoint - increment download counter"""
    document = db.query(Document).filter(Document.id == document_id).first()

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    document.download_count += 1
    db.commit()

    return {"message": "Download count incremented"}


@router.get("", response_model=List[DocumentResponse])
def list_documents(
    category: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Admin endpoint - get all documents"""
    query = db.query(Document)

    if category:
        query = query.filter(Document.category == category)

    return query.order_by(Document.order, Document.created_at.desc()).all()


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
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
    current_user: dict = Depends(get_current_user)
):
    """Admin endpoint - create new document"""
    db_document = Document(**document.model_dump())
    db.add(db_document)
    db.commit()
    db.refresh(db_document)

    return db_document


@router.put("/{document_id}", response_model=DocumentResponse)
def update_document(
    document_id: int,
    document: DocumentUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Admin endpoint - update document"""
    db_document = db.query(Document).filter(Document.id == document_id).first()

    if not db_document:
        raise HTTPException(status_code=404, detail="Document not found")

    update_data = document.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_document, field, value)

    db_document.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(db_document)

    return db_document


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_document(
    document_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Admin endpoint - soft delete document"""
    db_document = db.query(Document).filter(Document.id == document_id).first()

    if not db_document:
        raise HTTPException(status_code=404, detail="Document not found")

    db_document.is_active = False
    db.commit()

    return None
