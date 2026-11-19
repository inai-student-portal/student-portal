from fastapi import HTTPException
from sqlalchemy.orm import Session

from src.models.teacher import Teacher


def active_staff(db: Session, staff_id: int | None) -> Teacher | None:
    if staff_id is None:
        return None
    return db.query(Teacher).filter(Teacher.id == staff_id, Teacher.is_active.is_(True)).first()


def validate_staff(db: Session, staff_id: int | None) -> None:
    if staff_id is not None and active_staff(db, staff_id) is None:
        raise HTTPException(status_code=422, detail="Выберите действующего сотрудника из органиграммы.")
