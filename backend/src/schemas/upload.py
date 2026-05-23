from pydantic import BaseModel
from typing import Optional


class UploadResponse(BaseModel):
    """Response after successful file upload"""
    filename: str
    url: str
    size: int
    content_type: str


class DeleteFileRequest(BaseModel):
    """Request to delete a file"""
    file_path: str
