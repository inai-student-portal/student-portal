"""Optional editor metadata and per-club moderators."""
from alembic import op
import sqlalchemy as sa

revision = "0010_qa_editor_workflows"
down_revision = "0009_club_open_unique"
branch_labels = None
depends_on = None


def upgrade():
    for table in ("news", "events"):
        op.add_column(table, sa.Column("translations", sa.JSON(), nullable=True))
    op.add_column("news", sa.Column("related_ids", sa.JSON(), nullable=True))
    op.add_column("events", sa.Column("organizer_teacher_id", sa.Integer(), nullable=True))
    op.add_column("clubs", sa.Column("leader_teacher_id", sa.Integer(), nullable=True))
    op.create_table(
        "club_moderators",
        sa.Column("club_id", sa.Integer(), sa.ForeignKey("clubs.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
    )


def downgrade():
    op.drop_table("club_moderators")
    op.drop_column("clubs", "leader_teacher_id")
    op.drop_column("events", "organizer_teacher_id")
    op.drop_column("news", "related_ids")
    for table in ("events", "news"):
        op.drop_column(table, "translations")
