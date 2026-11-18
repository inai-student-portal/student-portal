"""Reject explicit null for nullable-on-PATCH fields backed by NOT NULL columns.

All fields may be omitted on partial updates; explicit null is not omission.
This check runs before Pydantic applies Optional[...] defaults.
"""
from typing import Any


def reject_explicit_nulls(value: Any, *required: str) -> Any:
    if isinstance(value, dict):
        invalid = [field for field in required if field in value and value[field] is None]
        if invalid:
            raise ValueError("These fields cannot be null: " + ", ".join(invalid))
    return value
