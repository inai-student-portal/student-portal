"""Enforce one pending/active club membership per student and club.

Revision ID: 0009_unique_open_club_applications
Revises: 0008_force_password_rotation
"""
from alembic import op
import sqlalchemy as sa

revision = "0009_unique_open_club_applications"
down_revision = "0008_force_password_rotation"
branch_labels = None
depends_on = None

CONDITION = sa.text("status IN ('pending', 'active')")


def upgrade():
    # Never silently discard live membership data during a migration.
    connection = op.get_bind()
    duplicate = connection.execute(sa.text(
        "SELECT user_id, club_id FROM club_memberships "
        "WHERE status IN ('pending', 'active') "
        "GROUP BY user_id, club_id HAVING COUNT(*) > 1 LIMIT 1"
    )).first()
    if duplicate:
        raise RuntimeError(
            "Duplicate active club memberships detected; reconcile them "
            "with the university before applying this migration"
        )
    op.create_index(
        "uq_club_member_open_application", "club_memberships",
        ["user_id", "club_id"], unique=True,
        postgresql_where=CONDITION, sqlite_where=CONDITION,
    )


def downgrade():
    op.drop_index("uq_club_member_open_application", table_name="club_memberships")
