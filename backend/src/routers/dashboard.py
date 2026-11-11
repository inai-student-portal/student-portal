"""Real administrative overview backed by database rows and audit events."""
from datetime import datetime, timedelta
from typing import List

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from src.config.database import get_db
from src.models.user import User
from src.models.news import News
from src.models.event import Event
from src.models.page import Page
from src.models.audit_log import AuditLog
from src.schemas.dashboard import DashboardStats, ActivityItem, MessagePreview
from src.utils.permissions import require_permission

router = APIRouter(prefix="/api/admin/dashboard", tags=["Dashboard"])


@router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("dashboard:read")),
):
    """Actual counts. No fabricated messages or historical view trends."""
    now = datetime.utcnow()
    last_week = now - timedelta(days=7)

    def count_active(model):
        return db.query(model).filter(model.is_active.is_(True)).count()

    def count_recent(model):
        return db.query(model).filter(
            model.is_active.is_(True),
            model.created_at >= last_week,
        ).count()

    news_views = db.query(func.sum(News.views)).filter(News.is_active.is_(True)).scalar() or 0
    events_views = db.query(func.sum(Event.views)).filter(Event.is_active.is_(True)).scalar() or 0

    return DashboardStats(
        pages_count=count_active(Page),
        news_count=count_active(News),
        events_count=count_active(Event),
        messages_count=0,  # No messages module exists.
        users_count=count_active(User),
        views_count=news_views + events_views,
        pages_change=f"+{count_recent(Page)}",
        news_change=f"+{count_recent(News)}",
        events_change=f"+{count_recent(Event)}",
        messages_change="—",
        users_change=f"+{count_recent(User)}",
        # View counters are totals, not time series; no valid week-on-week growth available.
        views_change="—",
    )


@router.get("/activity", response_model=List[ActivityItem])
def get_recent_activity(
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("audit:read")),
):
    """Recent real write actions, ordered by timestamp and ID."""
    events = db.query(AuditLog).order_by(
        AuditLog.created_at.desc(), AuditLog.id.desc()
    ).limit(limit).all()
    result = []
    now = datetime.utcnow()
    for entry in events:
        delta = max((now - entry.created_at).total_seconds(), 0)
        if delta < 3600:
            time = f"{int(delta // 60)} мин. назад"
        elif delta < 86400:
            time = f"{int(delta // 3600)} ч. назад"
        else:
            time = f"{int(delta // 86400)} дн. назад"
        result.append(ActivityItem(
            id=f"audit_{entry.id}",
            user=entry.actor_label,
            action=entry.action,
            target=f"{entry.entity_type} #{entry.entity_id}" if entry.entity_id is not None else entry.entity_type,
            time=time,
        ))
    return result


@router.get("/messages", response_model=List[MessagePreview])
def get_recent_messages(
    limit: int = Query(default=5, ge=1, le=50),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_permission("dashboard:read")),
):
    # A messaging module is explicitly outside current MVP scope.
    return []
