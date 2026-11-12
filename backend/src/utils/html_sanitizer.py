"""Allowlisted rich-text HTML for public CMS fields.

Sanitize on input and output: legacy database rows are untrusted too.
Only text formatting and ordinary links are supported. No scriptable elements,
event attributes, inline styles, embedded media or SVG are permitted.
"""
import nh3

ALLOWED_HTML_TAGS = {
    "p", "br", "div", "span", "strong", "b", "em", "i", "u",
    "ul", "ol", "li", "blockquote", "h2", "h3", "h4", "pre", "code",
    "a", "hr",
}

DROP_CONTENT_TAGS = {
    "script", "style", "iframe", "object", "embed", "svg", "math",
    "template", "form",
}


def sanitize_cms_html(value: str | None) -> str | None:
    """Remove unsafe markup and executable attributes while preserving basic HTML."""
    if value is None:
        return None
    return nh3.clean(
        value,
        tags=ALLOWED_HTML_TAGS,
        clean_content_tags=DROP_CONTENT_TAGS,
        attributes={"a": {"href", "title"}},
        url_schemes={"http", "https", "mailto"},
        link_rel="noopener noreferrer nofollow",
        strip_comments=True,
    )
