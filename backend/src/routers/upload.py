from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.orm import Session
from typing import Optional
import os
import uuid
import shutil
from pathlib import Path
from src.config.database import get_db
from src.models.user import User
from src.schemas.upload import UploadResponse, DeleteFileRequest
from src.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/admin/upload", tags=["Upload"])

# Upload directory configuration
UPLOAD_DIR = Path("uploads")
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
ALLOWED_DOCUMENT_EXTENSIONS = {".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".zip", ".rar"}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB
MAX_TEACHER_PHOTO_SIZE = 10 * 1024 * 1024  # 10MB for teacher photos
MAX_DOCUMENT_SIZE = 50 * 1024 * 1024  # 50MB for documents


def require_admin(current_user: User = Depends(get_current_user)):
    """
    Dependency to check if user is admin
    """
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    return current_user


def validate_image(file: UploadFile) -> None:
    """
    Validate uploaded image file
    """
    # Check file extension
    file_ext = Path(file.filename).suffix.lower()
    if file_ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid file type. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
        )

    # Check content type
    if not file.content_type.startswith("image/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be an image"
        )


def generate_unique_filename(original_filename: str) -> str:
    """
    Generate unique filename to avoid collisions
    """
    file_ext = Path(original_filename).suffix.lower()
    unique_id = uuid.uuid4().hex[:12]
    return f"{unique_id}{file_ext}"


@router.post("/news", response_model=UploadResponse)
async def upload_news_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Upload image for news (admin only)
    """
    # Validate file
    validate_image(file)

    # Check file size
    file.file.seek(0, 2)  # Seek to end
    file_size = file.file.tell()
    file.file.seek(0)  # Reset to beginning

    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. Maximum size: {MAX_FILE_SIZE / 1024 / 1024}MB"
        )

    # Create news directory if it doesn't exist
    news_dir = UPLOAD_DIR / "news"
    news_dir.mkdir(parents=True, exist_ok=True)

    # Generate unique filename
    filename = generate_unique_filename(file.filename)
    file_path = news_dir / filename

    # Save file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save file: {str(e)}"
        )

    # Return response
    return UploadResponse(
        filename=filename,
        url=f"/uploads/news/{filename}",
        size=file_size,
        content_type=file.content_type
    )


@router.post("/events", response_model=UploadResponse)
async def upload_event_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Upload image for events (admin only)
    """
    # Validate file
    validate_image(file)

    # Check file size
    file.file.seek(0, 2)
    file_size = file.file.tell()
    file.file.seek(0)

    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. Maximum size: {MAX_FILE_SIZE / 1024 / 1024}MB"
        )

    # Create events directory if it doesn't exist
    events_dir = UPLOAD_DIR / "events"
    events_dir.mkdir(parents=True, exist_ok=True)

    # Generate unique filename
    filename = generate_unique_filename(file.filename)
    file_path = events_dir / filename

    # Save file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save file: {str(e)}"
        )

    # Return response
    return UploadResponse(
        filename=filename,
        url=f"/uploads/events/{filename}",
        size=file_size,
        content_type=file.content_type
    )


@router.post("/clubs", response_model=UploadResponse)
async def upload_club_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Upload image for clubs (admin only)
    """
    # Validate file
    validate_image(file)

    # Check file size
    file.file.seek(0, 2)
    file_size = file.file.tell()
    file.file.seek(0)

    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. Maximum size: {MAX_FILE_SIZE / 1024 / 1024}MB"
        )

    # Create clubs directory if it doesn't exist
    clubs_dir = UPLOAD_DIR / "clubs"
    clubs_dir.mkdir(parents=True, exist_ok=True)

    # Generate unique filename
    filename = generate_unique_filename(file.filename)
    file_path = clubs_dir / filename

    # Save file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save file: {str(e)}"
        )

    # Return response
    return UploadResponse(
        filename=filename,
        file_url=f"/uploads/clubs/{filename}",
        size=file_size,
        content_type=file.content_type
    )


@router.post("/teachers", response_model=UploadResponse)
async def upload_teacher_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Upload photo for teachers/staff (admin only)
    Allows larger file size (10MB) for high-quality photos
    """
    # Validate file
    validate_image(file)

    # Check file size (10MB for teachers)
    file.file.seek(0, 2)
    file_size = file.file.tell()
    file.file.seek(0)

    if file_size > MAX_TEACHER_PHOTO_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. Maximum size: {MAX_TEACHER_PHOTO_SIZE / 1024 / 1024}MB"
        )

    # Create teachers directory if it doesn't exist
    teachers_dir = UPLOAD_DIR / "teachers"
    teachers_dir.mkdir(parents=True, exist_ok=True)

    # Generate unique filename
    filename = generate_unique_filename(file.filename)
    file_path = teachers_dir / filename

    # Save file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save file: {str(e)}"
        )

    # Return response
    return UploadResponse(
        filename=filename,
        url=f"/uploads/teachers/{filename}",
        size=file_size,
        content_type=file.content_type
    )


@router.post("/programs", response_model=UploadResponse)
async def upload_program_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Upload image for programs (admin only) - card image or hero image
    """
    # Validate file
    validate_image(file)

    # Check file size
    file.file.seek(0, 2)
    file_size = file.file.tell()
    file.file.seek(0)

    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. Maximum size: {MAX_FILE_SIZE / 1024 / 1024}MB"
        )

    # Create programs directory if it doesn't exist
    programs_dir = UPLOAD_DIR / "programs"
    programs_dir.mkdir(parents=True, exist_ok=True)

    # Generate unique filename
    filename = generate_unique_filename(file.filename)
    file_path = programs_dir / filename

    # Save file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save file: {str(e)}"
        )

    # Return response
    return UploadResponse(
        filename=filename,
        url=f"/uploads/programs/{filename}",
        size=file_size,
        content_type=file.content_type
    )


@router.post("/documents", response_model=UploadResponse)
async def upload_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Upload document file (admin only) - allows up to 50MB
    Supports: PDF, Word, Excel, PowerPoint, text files, archives
    """
    # Check file extension
    file_ext = Path(file.filename).suffix.lower()
    if file_ext not in ALLOWED_DOCUMENT_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid file type. Allowed: {', '.join(ALLOWED_DOCUMENT_EXTENSIONS)}"
        )

    # Check file size (50MB for documents)
    file.file.seek(0, 2)
    file_size = file.file.tell()
    file.file.seek(0)

    if file_size > MAX_DOCUMENT_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. Maximum size: {MAX_DOCUMENT_SIZE / 1024 / 1024}MB"
        )

    # Create documents directory if it doesn't exist
    documents_dir = UPLOAD_DIR / "documents"
    documents_dir.mkdir(parents=True, exist_ok=True)

    # Generate unique filename
    filename = generate_unique_filename(file.filename)
    file_path = documents_dir / filename

    # Save file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save file: {str(e)}"
        )

    # Return response
    return UploadResponse(
        filename=filename,
        url=f"/uploads/documents/{filename}",
        size=file_size,
        content_type=file.content_type
    )


@router.post("/partners", response_model=UploadResponse)
async def upload_partner_logo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Upload logo for partners (admin only) - allows up to 10MB
    """
    # Validate file
    validate_image(file)

    # Check file size (10MB for partner logos)
    file.file.seek(0, 2)
    file_size = file.file.tell()
    file.file.seek(0)

    if file_size > MAX_TEACHER_PHOTO_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. Maximum size: {MAX_TEACHER_PHOTO_SIZE / 1024 / 1024}MB"
        )

    # Create partners directory if it doesn't exist
    partners_dir = UPLOAD_DIR / "partners"
    partners_dir.mkdir(parents=True, exist_ok=True)

    # Generate unique filename
    filename = generate_unique_filename(file.filename)
    file_path = partners_dir / filename

    # Save file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save file: {str(e)}"
        )

    # Return response
    return UploadResponse(
        filename=filename,
        url=f"/uploads/partners/{filename}",
        size=file_size,
        content_type=file.content_type
    )


@router.post("/pages", response_model=UploadResponse)
async def upload_page_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Upload image for page content blocks (admin only) - allows up to 10MB
    """
    # Validate file
    validate_image(file)

    # Check file size (10MB for page images)
    file.file.seek(0, 2)
    file_size = file.file.tell()
    file.file.seek(0)

    if file_size > MAX_TEACHER_PHOTO_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. Maximum size: {MAX_TEACHER_PHOTO_SIZE / 1024 / 1024}MB"
        )

    # Create pages directory if it doesn't exist
    pages_dir = UPLOAD_DIR / "pages"
    pages_dir.mkdir(parents=True, exist_ok=True)

    # Generate unique filename
    filename = generate_unique_filename(file.filename)
    file_path = pages_dir / filename

    # Save file
    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save file: {str(e)}"
        )

    # Return response
    return UploadResponse(
        filename=filename,
        url=f"/uploads/pages/{filename}",
        size=file_size,
        content_type=file.content_type
    )


@router.delete("/file")
async def delete_file(
    request: DeleteFileRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Delete uploaded file (admin only)
    """
    # Validate path (security check)
    if ".." in request.file_path or request.file_path.startswith("/"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid file path"
        )

    # Construct full path
    file_path = Path(request.file_path.lstrip("/"))

    # Check if file exists
    if not file_path.exists():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File not found"
        )

    # Delete file
    try:
        os.remove(file_path)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete file: {str(e)}"
        )

    return {"message": "File deleted successfully"}
