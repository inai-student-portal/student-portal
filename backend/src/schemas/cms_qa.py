from typing import Literal

from pydantic import BaseModel, Field, field_validator

from src.utils.html_sanitizer import sanitize_cms_html

Locale = Literal["ru", "en", "ky", "de"]


class ContentTranslation(BaseModel):
    title: str = Field(default="", max_length=500)
    excerpt: str = Field(default="", max_length=3000)
    content: str = Field(default="", max_length=100_000)

    @field_validator("content")
    @classmethod
    def sanitize(cls, value: str) -> str:
        return sanitize_cms_html(value) or ""


Translations = dict[Locale, ContentTranslation]


def clean_page_blocks(value):
    if value is None:
        return None
    return [
        {**block, "content": sanitize_cms_html(block["content"])}
        if isinstance(block, dict) and block.get("format") == "html"
        and isinstance(block.get("content"), str) else block
        for block in value
    ]


def has_visible_text(value: str | None) -> bool:
    from html import unescape
    import re
    return bool(unescape(re.sub(r"<[^>]*>", "", value or "")).strip())


def blocks_have_content(blocks) -> bool:
    return any(isinstance(block, dict) and (
        (block.get("type") in {"text", "text-image"} and
         (has_visible_text(block.get("content")) if block.get("format") == "html"
          else bool(str(block.get("content") or "").strip()))) or
        (block.get("type") in {"image", "text-image"} and bool(str(block.get("image_url") or "").strip()))
    ) for block in (blocks or []))
