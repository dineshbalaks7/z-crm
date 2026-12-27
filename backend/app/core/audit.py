from sqlalchemy.orm import Session
from app.models import AuditLog


def log_audit(db: Session, user, action: str, entity_type: str, entity_id: str | None = None, details: str = "") -> None:
    db.add(
        AuditLog(
            user_id=user.id if user else None,
            user_email=user.email if user else "system",
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            details=details,
        )
    )
    db.commit()
