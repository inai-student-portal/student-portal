"""CMS URL slugs: Unicode-safe generation and strict editor input."""
import re
import unicodedata
from fastapi import HTTPException


def canonical_slug(title: str, supplied: str | None = None) -> str:
    """Generate a short URL slug if omitted, without stripping Cyrillic letters."""
    if supplied is None:
        normalized = unicodedata.normalize("NFKC", title).lower()
        slug = re.sub(r"[^\w]+", "-", normalized, flags=re.UNICODE)
        slug = re.sub(r"[_-]+", "-", slug).strip("-")[:200].rstrip("-")
    else:
        slug = supplied.strip()
    if not slug or not re.fullmatch(r"[\w-]+", slug, flags=re.UNICODE):
        raise HTTPException(
            status_code=422,
            detail="Slug must contain letters, digits, underscores or hyphens",
        )
    return slug
