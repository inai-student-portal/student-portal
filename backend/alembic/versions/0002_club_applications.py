"""Club application contact data and pending workflow.

Revision ID: 0002_club_applications
Revises: 0001_initial

Nullable contact preserves all existing memberships and their statuses.
"""
from alembic import op
import sqlalchemy as sa

revision = "0002_club_applications"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("club_memberships", sa.Column("contact", sa.String(length=128), nullable=True))


def downgrade():
    op.drop_column("club_memberships", "contact")
