"""Record administrative changes in the caller's database transaction."""
from sqlalchemy.orm import Session
from src.models.audit_log import AuditLog
from src.models.user import User


def record_audit(db: Session, actor: User, action: str, entity_type: str, entity_id: int | None):
    """No implicit commit: mutation and audit persist or roll back together."""
    db.add(AuditLog(
        actor_id=actor.id,
        actor_label=actor.full_name[:200],
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
    ))
