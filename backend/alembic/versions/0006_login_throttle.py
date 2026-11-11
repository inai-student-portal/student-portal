"""Database-backed failed login attempts (hashed client and account keys).

Revision ID: 0006_login_throttle
Revises: 0005_admin_audit
"""
from alembic import op
import sqlalchemy as sa

revision = "0006_login_throttle"
down_revision = "0005_admin_audit"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "login_attempts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("client_hash", sa.String(64), nullable=False),
        sa.Column("account_hash", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
    )
    op.create_index("ix_login_attempts_client_created", "login_attempts", ["client_hash", "created_at"])
    op.create_index("ix_login_attempts_pair_created", "login_attempts", ["client_hash", "account_hash", "created_at"])
    op.create_index("ix_login_attempts_created", "login_attempts", ["created_at"])


def downgrade():
    op.drop_index("ix_login_attempts_created", table_name="login_attempts")
    op.drop_index("ix_login_attempts_pair_created", table_name="login_attempts")
    op.drop_index("ix_login_attempts_client_created", table_name="login_attempts")
    op.drop_table("login_attempts")
