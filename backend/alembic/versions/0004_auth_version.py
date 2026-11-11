"""Versioned user sessions: invalidate all older JWTs on logout/password change.

Revision ID: 0004_auth_version
Revises: 0003_resumes
"""
from alembic import op
import sqlalchemy as sa

revision = "0004_auth_version"
down_revision = "0003_resumes"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column(
        "auth_version", sa.Integer(), nullable=False, server_default="0"
    ))


def downgrade():
    op.drop_column("users", "auth_version")
