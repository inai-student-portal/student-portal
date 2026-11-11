"""SP-008 baseline schema of the original eleven Student Portal SQLAlchemy models.

Revision ID: 0001_initial
Revises:
Create Date: 2026-11-11

Generated as a fixed snapshot, not a runtime metadata.create_all() call.
Existing SQLite databases must be inspected separately; never run this baseline
against an existing populated schema without an explicit migration plan.
"""
from alembic import op
import sqlalchemy as sa

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table("users",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("email", sa.String, nullable=False),
        sa.Column("hashed_password", sa.String, nullable=False),
        sa.Column("full_name", sa.String, nullable=False),
        sa.Column("short_name", sa.String, nullable=True),
        sa.Column("role", sa.String),
        sa.Column("course", sa.String, nullable=True),
        sa.Column("group", sa.String, nullable=True),
        sa.Column("direction", sa.String, nullable=True),
        sa.Column("is_active", sa.Boolean),
        sa.Column("created_at", sa.DateTime),
        sa.Column("updated_at", sa.DateTime),
    )
    op.create_index("ix_users_id", "users", ["id"], unique=False)
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table("clubs",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("name", sa.String, nullable=False),
        sa.Column("slug", sa.String, nullable=True),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("category", sa.String, nullable=True),
        sa.Column("activities", sa.JSON, nullable=True),
        sa.Column("quote", sa.Text, nullable=True),
        sa.Column("image_url", sa.String, nullable=True),
        sa.Column("benefits", sa.JSON, nullable=True),
        sa.Column("leader_name", sa.String, nullable=True),
        sa.Column("leader_role", sa.String, nullable=True),
        sa.Column("leader_email", sa.String, nullable=True),
        sa.Column("leader_image", sa.String, nullable=True),
        sa.Column("is_active", sa.Boolean),
        sa.Column("created_at", sa.DateTime),
        sa.Column("updated_at", sa.DateTime),
    )
    op.create_index("ix_clubs_id", "clubs", ["id"], unique=False)
    op.create_index("ix_clubs_name", "clubs", ["name"], unique=True)
    op.create_index("ix_clubs_slug", "clubs", ["slug"], unique=True)

    op.create_table("documents",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("title", sa.String, nullable=False),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("file_path", sa.String, nullable=False),
        sa.Column("file_name", sa.String, nullable=False),
        sa.Column("file_size", sa.Integer, nullable=True),
        sa.Column("file_type", sa.String, nullable=True),
        sa.Column("category", sa.String, nullable=False),
        sa.Column("version", sa.String, nullable=True)  # Document version (e.g., "1.0", "2023"),
        sa.Column("author", sa.String, nullable=True),
        sa.Column("order", sa.Integer),
        sa.Column("is_active", sa.Boolean),
        sa.Column("is_published", sa.Boolean),
        sa.Column("download_count", sa.Integer),
        sa.Column("created_at", sa.DateTime),
        sa.Column("updated_at", sa.DateTime),
    )
    op.create_index("ix_documents_id", "documents", ["id"], unique=False)
    op.create_index("ix_documents_title", "documents", ["title"], unique=False)
    op.create_index("ix_documents_category", "documents", ["category"], unique=False)

    op.create_table("events",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("title", sa.String, nullable=False),
        sa.Column("slug", sa.String, nullable=False),
        sa.Column("excerpt", sa.Text, nullable=True),
        sa.Column("content", sa.Text, nullable=False),
        sa.Column("category", sa.String, nullable=True),
        sa.Column("tags", sa.JSON, nullable=True),
        sa.Column("event_date", sa.Date, nullable=True),
        sa.Column("event_time", sa.String, nullable=True)  # Time of the event (stored as string like "14:00"),
        sa.Column("location", sa.String, nullable=True),
        sa.Column("organizer", sa.String, nullable=True),
        sa.Column("status", sa.String),
        sa.Column("views", sa.Integer),
        sa.Column("cover_image", sa.String, nullable=True),
        sa.Column("is_featured", sa.Boolean)  # Featured event (show in slider),
        sa.Column("seo_title", sa.String, nullable=True),
        sa.Column("seo_description", sa.Text, nullable=True),
        sa.Column("seo_keywords", sa.String, nullable=True),
        sa.Column("author_id", sa.Integer, nullable=True),
        sa.Column("is_active", sa.Boolean),
        sa.Column("created_at", sa.DateTime),
        sa.Column("updated_at", sa.DateTime),
    )
    op.create_index("ix_events_id", "events", ["id"], unique=False)
    op.create_index("ix_events_title", "events", ["title"], unique=False)
    op.create_index("ix_events_slug", "events", ["slug"], unique=True)

    op.create_table("news",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("title", sa.String, nullable=False),
        sa.Column("slug", sa.String, nullable=False),
        sa.Column("excerpt", sa.Text, nullable=True),
        sa.Column("content", sa.Text, nullable=False),
        sa.Column("category", sa.String, nullable=True),
        sa.Column("tags", sa.JSON, nullable=True),
        sa.Column("status", sa.String),
        sa.Column("publish_date", sa.DateTime, nullable=True),
        sa.Column("views", sa.Integer),
        sa.Column("cover_image", sa.String, nullable=True),
        sa.Column("is_pinned", sa.Boolean),
        sa.Column("seo_title", sa.String, nullable=True),
        sa.Column("seo_description", sa.Text, nullable=True),
        sa.Column("seo_keywords", sa.String, nullable=True),
        sa.Column("author_id", sa.Integer, nullable=True),
        sa.Column("is_active", sa.Boolean),
        sa.Column("created_at", sa.DateTime),
        sa.Column("updated_at", sa.DateTime),
    )
    op.create_index("ix_news_id", "news", ["id"], unique=False)
    op.create_index("ix_news_title", "news", ["title"], unique=False)
    op.create_index("ix_news_slug", "news", ["slug"], unique=True)

    op.create_table("pages",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("title", sa.String, nullable=False),
        sa.Column("slug", sa.String, nullable=False),
        sa.Column("content_blocks", sa.JSON, nullable=True),
        sa.Column("content", sa.Text, nullable=True),
        sa.Column("template_type", sa.String),
        sa.Column("show_in_menu", sa.Boolean),
        sa.Column("menu_location", sa.String),
        sa.Column("menu_order", sa.Integer),
        sa.Column("meta_title", sa.String, nullable=True),
        sa.Column("meta_description", sa.Text, nullable=True),
        sa.Column("meta_keywords", sa.String, nullable=True),
        sa.Column("is_published", sa.Boolean),
        sa.Column("author_id", sa.Integer, nullable=True),
        sa.Column("is_active", sa.Boolean),
        sa.Column("created_at", sa.DateTime),
        sa.Column("updated_at", sa.DateTime),
    )
    op.create_index("ix_pages_id", "pages", ["id"], unique=False)
    op.create_index("ix_pages_title", "pages", ["title"], unique=False)
    op.create_index("ix_pages_slug", "pages", ["slug"], unique=True)

    op.create_table("partners",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("title", sa.String, nullable=False),
        sa.Column("logo", sa.String, nullable=True),
        sa.Column("short_desc", sa.Text, nullable=True),
        sa.Column("link", sa.String, nullable=True),
        sa.Column("details", sa.JSON, nullable=True),
        sa.Column("order", sa.Integer),
        sa.Column("is_active", sa.Boolean),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_partners_id", "partners", ["id"], unique=False)

    op.create_table("programs",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("title", sa.String, nullable=False),
        sa.Column("slug", sa.String, nullable=False),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("image", sa.String, nullable=True),
        sa.Column("category", sa.String, nullable=False),
        sa.Column("hero_image", sa.String, nullable=True),
        sa.Column("intro_text", sa.Text, nullable=True),
        sa.Column("career_text", sa.Text, nullable=True),
        sa.Column("conclusion_text", sa.Text, nullable=True),
        sa.Column("features", sa.JSON, nullable=True),
        sa.Column("skills", sa.JSON, nullable=True),
        sa.Column("curriculum", sa.JSON, nullable=True),
        sa.Column("order", sa.Integer),
        sa.Column("is_active", sa.Boolean),
        sa.Column("is_published", sa.Boolean),
        sa.Column("created_at", sa.DateTime),
        sa.Column("updated_at", sa.DateTime),
    )
    op.create_index("ix_programs_id", "programs", ["id"], unique=False)
    op.create_index("ix_programs_title", "programs", ["title"], unique=False)
    op.create_index("ix_programs_slug", "programs", ["slug"], unique=True)
    op.create_index("ix_programs_category", "programs", ["category"], unique=False)

    op.create_table("settings",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("key", sa.String, nullable=False),
        sa.Column("value", sa.Text, nullable=True),
        sa.Column("category", sa.String, nullable=True),
        sa.Column("description", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime),
        sa.Column("updated_at", sa.DateTime),
    )
    op.create_index("ix_settings_id", "settings", ["id"], unique=False)
    op.create_index("ix_settings_key", "settings", ["key"], unique=True)

    op.create_table("teachers",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("full_name", sa.String, nullable=False),
        sa.Column("short_name", sa.String, nullable=True),
        sa.Column("role", sa.String, nullable=True),
        sa.Column("email", sa.String, nullable=True),
        sa.Column("phone", sa.String, nullable=True),
        sa.Column("photo", sa.String, nullable=True),
        sa.Column("academic_title", sa.String, nullable=True),
        sa.Column("degree", sa.String, nullable=True),
        sa.Column("education", sa.JSON, nullable=True),
        sa.Column("qualifications", sa.JSON, nullable=True),
        sa.Column("achievements", sa.JSON, nullable=True),
        sa.Column("category", sa.String, nullable=False),
        sa.Column("order", sa.Integer),
        sa.Column("is_active", sa.Boolean),
        sa.Column("created_at", sa.DateTime),
        sa.Column("updated_at", sa.DateTime),
    )
    op.create_index("ix_teachers_id", "teachers", ["id"], unique=False)
    op.create_index("ix_teachers_full_name", "teachers", ["full_name"], unique=False)
    op.create_index("ix_teachers_category", "teachers", ["category"], unique=False)

    op.create_table("club_memberships",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("user_id", sa.Integer, sa.ForeignKey("users.id"), nullable=False),
        sa.Column("club_id", sa.Integer, sa.ForeignKey("clubs.id"), nullable=False),
        sa.Column("status", sa.String),
        sa.Column("joined_at", sa.DateTime),
        sa.Column("left_at", sa.DateTime, nullable=True),
    )
    op.create_index("ix_club_memberships_id", "club_memberships", ["id"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_club_memberships_id", table_name="club_memberships")
    op.drop_table("club_memberships")
    op.drop_index("ix_teachers_id", table_name="teachers")
    op.drop_index("ix_teachers_full_name", table_name="teachers")
    op.drop_index("ix_teachers_category", table_name="teachers")
    op.drop_table("teachers")
    op.drop_index("ix_settings_id", table_name="settings")
    op.drop_index("ix_settings_key", table_name="settings")
    op.drop_table("settings")
    op.drop_index("ix_programs_id", table_name="programs")
    op.drop_index("ix_programs_title", table_name="programs")
    op.drop_index("ix_programs_slug", table_name="programs")
    op.drop_index("ix_programs_category", table_name="programs")
    op.drop_table("programs")
    op.drop_index("ix_partners_id", table_name="partners")
    op.drop_table("partners")
    op.drop_index("ix_pages_id", table_name="pages")
    op.drop_index("ix_pages_title", table_name="pages")
    op.drop_index("ix_pages_slug", table_name="pages")
    op.drop_table("pages")
    op.drop_index("ix_news_id", table_name="news")
    op.drop_index("ix_news_title", table_name="news")
    op.drop_index("ix_news_slug", table_name="news")
    op.drop_table("news")
    op.drop_index("ix_events_id", table_name="events")
    op.drop_index("ix_events_title", table_name="events")
    op.drop_index("ix_events_slug", table_name="events")
    op.drop_table("events")
    op.drop_index("ix_documents_id", table_name="documents")
    op.drop_index("ix_documents_title", table_name="documents")
    op.drop_index("ix_documents_category", table_name="documents")
    op.drop_table("documents")
    op.drop_index("ix_clubs_id", table_name="clubs")
    op.drop_index("ix_clubs_name", table_name="clubs")
    op.drop_index("ix_clubs_slug", table_name="clubs")
    op.drop_table("clubs")
    op.drop_index("ix_users_id", table_name="users")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
