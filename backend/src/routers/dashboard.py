from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List
from datetime import datetime, timedelta
from src.config.database import get_db
from src.models.user import User
from src.models.news import News
from src.models.event import Event
from src.models.club import Club
from src.models.page import Page
from src.schemas.dashboard import DashboardStats, ActivityItem, MessagePreview
from src.utils.dependencies import get_current_user

router = APIRouter(prefix="/api/admin/dashboard", tags=["Dashboard"])


def require_admin(current_user: User = Depends(get_current_user)):
    """
    Dependency to check if user is admin
    """
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required"
        )
    return current_user


@router.get("/stats", response_model=DashboardStats)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Get dashboard statistics (admin only)
    """
    # Count total records
    pages_count = db.query(Page).filter(Page.is_active == True).count()
    news_count = db.query(News).filter(News.is_active == True).count()
    events_count = db.query(Event).filter(Event.is_active == True).count()
    messages_count = 0  # TODO: Add when messages module is implemented
    users_count = db.query(User).filter(User.is_active == True).count()

    # Calculate total views
    news_views = db.query(func.sum(News.views)).filter(News.is_active == True).scalar() or 0
    events_views = db.query(func.sum(Event.views)).filter(Event.is_active == True).scalar() or 0
    views_count = news_views + events_views

    # Calculate changes (comparing with last week)
    one_week_ago = datetime.utcnow() - timedelta(days=7)

    pages_last_week = db.query(Page).filter(
        Page.is_active == True,
        Page.created_at >= one_week_ago
    ).count()

    news_last_week = db.query(News).filter(
        News.is_active == True,
        News.created_at >= one_week_ago
    ).count()

    events_last_week = db.query(Event).filter(
        Event.is_active == True,
        Event.created_at >= one_week_ago
    ).count()

    users_last_week = db.query(User).filter(
        User.is_active == True,
        User.created_at >= one_week_ago
    ).count()

    # Calculate views change percentage (comparing with last week)
    two_weeks_ago = datetime.utcnow() - timedelta(days=14)

    news_views_last_week = db.query(func.sum(News.views)).filter(
        News.is_active == True,
        News.created_at >= one_week_ago
    ).scalar() or 0

    news_views_prev_week = db.query(func.sum(News.views)).filter(
        News.is_active == True,
        News.created_at >= two_weeks_ago,
        News.created_at < one_week_ago
    ).scalar() or 0

    if news_views_prev_week > 0:
        views_change_pct = int(((news_views_last_week - news_views_prev_week) / news_views_prev_week) * 100)
        views_change = f"+{views_change_pct}%" if views_change_pct > 0 else f"{views_change_pct}%"
    else:
        views_change = "+0%"

    return DashboardStats(
        pages_count=pages_count,
        news_count=news_count,
        events_count=events_count,
        messages_count=messages_count,
        users_count=users_count,
        views_count=views_count,
        pages_change=f"+{pages_last_week}",
        news_change=f"+{news_last_week}",
        events_change=f"+{events_last_week}",
        messages_change="+0",
        users_change=f"+{users_last_week}",
        views_change=views_change
    )


@router.get("/activity", response_model=List[ActivityItem])
def get_recent_activity(
    limit: int = 10,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Get recent activity log (admin only)
    """
    activities = []

    # Get recent news
    recent_news = db.query(News).filter(
        News.is_active == True
    ).order_by(News.created_at.desc()).limit(5).all()

    for news in recent_news:
        author = db.query(User).filter(User.id == news.author_id).first()
        author_name = author.full_name if author else "Администратор Системы"

        time_diff = datetime.utcnow() - news.created_at
        if time_diff.total_seconds() < 3600:
            time_str = f"{int(time_diff.total_seconds() // 60)} мин. назад"
        elif time_diff.total_seconds() < 86400:
            time_str = f"{int(time_diff.total_seconds() // 3600)} час назад"
        else:
            time_str = f"{time_diff.days} дней назад"

        activities.append(ActivityItem(
            id=f"news_{news.id}",
            user=author_name,
            action="опубликовал новость",
            target=news.title,
            time=time_str
        ))

    # Get recent events
    recent_events = db.query(Event).filter(
        Event.is_active == True
    ).order_by(Event.created_at.desc()).limit(5).all()

    for event in recent_events:
        author = db.query(User).filter(User.id == event.author_id).first()
        author_name = author.full_name if author else "Администратор Системы"

        time_diff = datetime.utcnow() - event.created_at
        if time_diff.total_seconds() < 3600:
            time_str = f"{int(time_diff.total_seconds() // 60)} мин. назад"
        elif time_diff.total_seconds() < 86400:
            time_str = f"{int(time_diff.total_seconds() // 3600)} час назад"
        else:
            time_str = f"{time_diff.days} дней назад"

        activities.append(ActivityItem(
            id=f"event_{event.id}",
            user=author_name,
            action="создал мероприятие",
            target=event.title,
            time=time_str
        ))

    # Get recent pages
    recent_pages = db.query(Page).filter(
        Page.is_active == True
    ).order_by(Page.created_at.desc()).limit(5).all()

    for page in recent_pages:
        author = db.query(User).filter(User.id == page.author_id).first()
        author_name = author.full_name if author else "Администратор Системы"

        time_diff = datetime.utcnow() - page.created_at
        if time_diff.total_seconds() < 3600:
            time_str = f"{int(time_diff.total_seconds() // 60)} мин. назад"
        elif time_diff.total_seconds() < 86400:
            time_str = f"{int(time_diff.total_seconds() // 3600)} час назад"
        else:
            time_str = f"{time_diff.days} дней назад"

        activities.append(ActivityItem(
            id=f"page_{page.id}",
            user=author_name,
            action="создал страницу",
            target=page.title,
            time=time_str
        ))

    # Sort by most recent and limit
    # Since we're getting items from different tables, we need to sort them properly
    # For now, just return the combined list limited
    return activities[:limit]


@router.get("/messages", response_model=List[MessagePreview])
def get_recent_messages(
    limit: int = 5,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin)
):
    """
    Get recent messages preview (admin only)
    Mock data for now - will be real when messages module is added
    """
    # Mock data for now
    mock_messages = [
        MessagePreview(
            id=1,
            name="Асан Алиев",
            email="asan@mail.ru",
            subject="Вопрос по поводу поступления и грантов",
            time="14:32",
            unread=True
        ),
        MessagePreview(
            id=2,
            name="Елена Петрова",
            email="elena.p@gmail.com",
            subject="Сотрудничество и стажировки в Германии",
            time="Вчера",
            unread=False
        ),
        MessagePreview(
            id=3,
            name="Бакыт Нусупов",
            email="bakyt_n@inai.kg",
            subject="Проблема с доступом в личный кабинет студента",
            time="22 мая",
            unread=False
        )
    ]

    return mock_messages[:limit]
