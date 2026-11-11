"""Shared upload validation for Student Portal.

Do not trust filename extensions or client-supplied Content-Type.
Only store files after decoding/validating them under an allowlisted format.
"""
from io import BytesIO
from pathlib import Path
import zipfile

from fastapi import HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError

IMAGE_FORMATS = {
    ".jpg": ("JPEG", "image/jpeg"),
    ".jpeg": ("JPEG", "image/jpeg"),
    ".png": ("PNG", "image/png"),
    ".gif": ("GIF", "image/gif"),
    ".webp": ("WEBP", "image/webp"),
}
DOC_FORMATS = {
    ".pdf": "application/pdf",
    ".txt": "text/plain",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".zip": "application/zip",
}
MAX_ARCHIVE_ENTRIES = 1024
MAX_UNCOMPRESSED_BYTES = 200 * 1024 * 1024
MAX_IMAGE_PIXELS = 35_000_000
Image.MAX_IMAGE_PIXELS = MAX_IMAGE_PIXELS


def bad_file(message: str) -> HTTPException:
    return HTTPException(status_code=400, detail=message)


def _decode_image(data: bytes, expected: str) -> None:
    try:
        # verify() validates the actual image structure, not just its header.
        with Image.open(BytesIO(data)) as image:
            if image.format != expected:
                raise bad_file("Image content does not match filename extension")
            if image.width * image.height > MAX_IMAGE_PIXELS:
                raise bad_file("Image dimensions exceed the permitted limit")
            image.verify()
        # Decode the pixels too: a valid header with a truncated body is unsafe.
        with Image.open(BytesIO(data)) as image:
            image.load()
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise bad_file("Invalid or damaged image file") from None


def _validate_zip(data: bytes, extension: str) -> None:
    try:
        with zipfile.ZipFile(BytesIO(data)) as archive:
            names = archive.namelist()
            if not names or len(names) > MAX_ARCHIVE_ENTRIES:
                raise bad_file("Invalid or oversized archive")
            infos = archive.infolist()
            if sum(entry.file_size for entry in infos) > MAX_UNCOMPRESSED_BYTES:
                raise bad_file("Uncompressed archive exceeds size limit")
            if any(
                entry.filename.startswith(("/", "\\"))
                or ".." in Path(entry.filename.replace("\\", "/")).parts
                for entry in infos
            ):
                raise bad_file("Archive contains unsafe paths")
            if extension == ".docx" and "word/document.xml" not in names:
                raise bad_file("Not a valid Word document")
            if extension == ".xlsx" and "xl/workbook.xml" not in names:
                raise bad_file("Not a valid Excel document")
            if extension == ".pptx" and "ppt/presentation.xml" not in names:
                raise bad_file("Not a valid PowerPoint document")
            if extension in {".docx", ".xlsx", ".pptx"} and "[Content_Types].xml" not in names:
                raise bad_file("Missing Office file manifest")
            # Read through archive entries to verify CRC; bound by total size above.
            for entry in infos:
                with archive.open(entry) as stream:
                    while stream.read(1024 * 1024):
                        pass
    except HTTPException:
        raise
    except (zipfile.BadZipFile, RuntimeError, OSError, ValueError, EOFError):
        raise bad_file("Invalid or corrupt ZIP-based file") from None


def validate_upload(file: UploadFile, *, is_document: bool, max_bytes: int) -> tuple[bytes, str]:
    filename = file.filename or ""
    extension = Path(filename).suffix.lower()
    allowed = DOC_FORMATS if is_document else IMAGE_FORMATS
    if extension not in allowed:
        raise bad_file("File extension is not permitted")

    # Read no more than max_bytes+1 into memory. Reject before writing to disk.
    data = file.file.read(max_bytes + 1)
    if not data:
        raise bad_file("Empty file not permitted")
    if len(data) > max_bytes:
        raise HTTPException(status_code=413, detail="Uploaded file is too large")

    if is_document:
        media_type = DOC_FORMATS[extension]
        if extension == ".pdf":
            if not data.startswith(b"%PDF-") or b"%%EOF" not in data[-2048:]:
                raise bad_file("Invalid PDF structure")
        elif extension == ".txt":
            try:
                decoded = data.decode("utf-8-sig")
            except UnicodeDecodeError:
                raise bad_file("Text files must use UTF-8") from None
            if "\x00" in decoded:
                raise bad_file("Binary data is not permitted as text")
        else:
            _validate_zip(data, extension)
    else:
        expected_format, media_type = IMAGE_FORMATS[extension]
        _decode_image(data, expected_format)

    # MIME headers are untrusted but must not contradict the verified format.
    # application/octet-stream is permitted for browsers that omit an exact type.
    declared_type = (file.content_type or "").lower().split(";", 1)[0].strip()
    if declared_type not in (media_type, "application/octet-stream"):
        raise bad_file("Declared Content-Type does not match verified file format")

    return data, media_type
