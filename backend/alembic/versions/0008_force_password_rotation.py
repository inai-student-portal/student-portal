"""Require rotation of temporary helpdesk-reset passwords.

Revision ID: 0008_force_password_rotation
Revises: 0007_staff_totp_mfa
"""
from alembic import op
import sqlalchemy as sa

revision = "0008_force_password_rotation"
down_revision = "0007_staff_totp_mfa"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column(
        "must_change_password", sa.Boolean(), nullable=False,
        server_default=sa.text("false"),
    ))


def downgrade():
    op.drop_column("users", "must_change_password")
