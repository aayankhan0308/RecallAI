
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Reminder

router = APIRouter(
    prefix="/api/reminders",
    tags=["Reminders"],
)


class ReminderUpdate(BaseModel):
    completed: bool


def reminder_to_dict(reminder):
    return {
        "id": reminder.id,
        "patient_id": reminder.patient_id,
        "title": reminder.title,
        "reminder_time": reminder.reminder_time.strftime("%I:%M %p"),
        "reminder_date": (
            reminder.reminder_date.isoformat()
            if reminder.reminder_date else None
        ),
        "completed": reminder.completed,
    }


@router.get("/{patient_id}")
def get_reminders(
    patient_id: int,
    db: Session = Depends(get_db),
):
    reminders = (
        db.query(Reminder)
        .filter(Reminder.patient_id == patient_id)
        .order_by(Reminder.reminder_time)
        .all()
    )

    return [reminder_to_dict(item) for item in reminders]


@router.patch("/{reminder_id}")
def update_reminder(
    reminder_id: int,
    data: ReminderUpdate,
    db: Session = Depends(get_db),
):
    reminder = (
        db.query(Reminder)
        .filter(Reminder.id == reminder_id)
        .first()
    )

    if not reminder:
        raise HTTPException(
            status_code=404,
            detail="Reminder not found",
        )

    try:
        reminder.completed = data.completed
        db.commit()
        db.refresh(reminder)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Could not update reminder status.",
        )

    return reminder_to_dict(reminder)
