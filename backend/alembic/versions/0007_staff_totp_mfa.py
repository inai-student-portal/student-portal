"""Opt-in encrypted TOTP MFA for staff accounts.

Revision ID: 0007_staff_totp_mfa
Revises: 0006_login_throttle
"""
from alembic import op
import sqlalchemy as sa

revision = "0007_staff_totp_mfa"
down_revision = "0006_login_throttle"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("mfa_enabled", sa.Boolean(), nullable=False,
                                     server_default=sa.text("false")))
    op.add_column("users", sa.Column("mfa_secret_encrypted", sa.String(512), nullable=True))
    op.add_column("users", sa.Column("mfa_pending_secret_encrypted", sa.String(512), nullable=True))
    op.add_column("users", sa.Column("mfa_pending_created_at", sa.DateTime(), nullable=True))
    op.add_column("users", sa.Column("mfa_last_counter", sa.Integer(), nullable=True))
    op.add_column("users", sa.Column("mfa_recovery_hashes", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("users", "mfa_recovery_hashes")
    op.drop_column("users", "mfa_last_counter")
    op.drop_column("users", "mfa_pending_created_at")
    op.drop_column("users", "mfa_pending_secret_encrypted")
    op.drop_column("users", "mfa_secret_encrypted")
    op.drop_column("users", "mfa_enabled")
