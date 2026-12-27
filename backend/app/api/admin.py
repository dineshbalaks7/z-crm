from __future__ import annotations

import csv
import io
from collections import Counter, defaultdict
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from sqlalchemy.orm import Session

from app.core.audit import log_audit
from app.core.db import get_db
from app.core.security import generate_api_key, get_current_user, hash_password, require_roles
from app.models import ApiKey, AuditLog, CompanySettings, Customer, Enquiry, FollowUp, Lead, Opportunity, Quotation, User
from app.schemas import AuditLogOut, CompanySettingsIn, CompanySettingsOut, UserCreate, UserOut, UserUpdate

router = APIRouter(prefix="/api", tags=["Dashboard, Reports & Admin"])


@router.get("/dashboard/summary")
def dashboard_summary(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    total_customers = db.query(Customer).count()
    total_leads = db.query(Lead).count()
    pending_enquiries = db.query(Enquiry).filter(Enquiry.status == "Pending").count()
    converted_leads = db.query(Lead).filter(Lead.status == "Converted").count()
    conversion_rate = round((converted_leads / total_leads * 100), 1) if total_leads else 0.0

    opps = db.query(Opportunity).all()
    pipeline_by_stage = defaultdict(float)
    stage_counts = Counter()
    total_revenue = 0.0
    for o in opps:
        pipeline_by_stage[o.stage] += o.expected_revenue
        stage_counts[o.stage] += 1
        if o.stage == "Won":
            total_revenue += o.expected_revenue

    monthly = defaultdict(float)
    for o in opps:
        key = o.created_at.strftime("%b %Y")
        monthly[key] += o.expected_revenue
    revenue_series = [{"month": k, "revenue": round(v, 2)} for k, v in list(monthly.items())[-6:]]

    upcoming_fu = [
        {"id": f.id, "title": f.title, "due_at": f.due_at, "activity_type": f.activity_type, "status": f.status}
        for f in db.query(FollowUp).filter(FollowUp.status == "Upcoming").order_by(FollowUp.due_at.asc()).limit(6).all()
    ]
    overdue_count = sum(
        1 for f in db.query(FollowUp).filter(FollowUp.status == "Upcoming").all()
        if (f.due_at if f.due_at.tzinfo else f.due_at.replace(tzinfo=timezone.utc)) < now
    )
    recent_audit = [AuditLogOut.model_validate(a) for a in db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(6).all()]

    return {
        "total_customers": total_customers,
        "total_leads": total_leads,
        "pending_enquiries": pending_enquiries,
        "total_revenue": round(total_revenue, 2),
        "conversion_rate": conversion_rate,
        "overdue_follow_ups": overdue_count,
        "pipeline_stages": [
            {"stage": s, "revenue": round(pipeline_by_stage[s], 2), "count": stage_counts[s]}
            for s in ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
        ],
        "revenue_series": revenue_series,
        "upcoming_follow_ups": upcoming_fu,
        "recent_activities": recent_audit,
    }


@router.get("/reports/export")
def export_report(
    report_type: str = Query(...),  # pending_enquiries|lead_conversion|customers|exec_performance|monthly_sales|overdue_follow_ups
    fmt: str = Query(default="xlsx"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    if report_type == "pending_enquiries":
        items = db.query(Enquiry).filter(Enquiry.status == "Pending").all()
        headers = ["Code", "Customer", "Email", "Company", "Priority", "Value", "Assigned"]
        rows = [[i.code, i.customer_name, i.email, i.company or "", i.priority, i.estimated_value, i.assigned_to_id or "Unassigned"] for i in items]
    elif report_type == "lead_conversion":
        items = db.query(Lead).all()
        headers = ["Code", "Name", "Email", "Source", "Status", "Priority", "Value"]
        rows = [[i.code, i.name, i.email, i.source, i.status, i.priority, i.estimated_value] for i in items]
    elif report_type == "customers":
        items = db.query(Customer).all()
        headers = ["Name", "Type", "Email", "Company", "City", "Industry", "Priority"]
        rows = [[i.name, i.customer_type, i.email, i.company or "", i.city or "", i.industry or "", i.priority] for i in items]
    elif report_type == "overdue_follow_ups":
        items = [f for f in db.query(FollowUp).filter(FollowUp.status == "Upcoming").all() if (f.due_at if f.due_at.tzinfo else f.due_at.replace(tzinfo=timezone.utc)) < now]
        headers = ["Title", "Type", "Related", "Due At", "Status"]
        rows = [[i.title, i.activity_type, i.related_name, i.due_at.isoformat(), i.status] for i in items]
    elif report_type == "exec_performance":
        users = db.query(User).filter(User.role == "sales_executive").all()
        headers = ["Executive", "Email", "Enquiries", "Won Opportunities", "Won Revenue"]
        rows = []
        for u in users:
            enq_c = db.query(Enquiry).filter(Enquiry.assigned_to_id == u.id).count()
            won = db.query(Opportunity).filter(Opportunity.assigned_to_id == u.id, Opportunity.stage == "Won").all()
            rows.append([u.full_name, u.email, enq_c, len(won), round(sum(o.expected_revenue for o in won), 2)])
    else:  # monthly_sales
        opps = db.query(Opportunity).all()
        headers = ["Title", "Customer", "Stage", "Expected Revenue", "Probability"]
        rows = [[o.title, o.customer_name, o.stage, o.expected_revenue, o.probability] for o in opps]

    if fmt.lower() == "csv":
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(headers)
        for r in rows:
            w.writerow(r)
        return StreamingResponse(io.BytesIO(buf.getvalue().encode("utf-8-sig")), media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="zcrm_{report_type}.csv"'})

    wb = Workbook()
    ws = wb.active
    ws.append(headers)
    for r in rows:
        ws.append(r)
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": f'attachment; filename="zcrm_{report_type}.xlsx"'})


# ---------------- Users & Admin ----------------
@router.get("/users", response_model=list[UserOut])
def list_users(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return [UserOut.model_validate(u) for u in db.query(User).order_by(User.full_name.asc()).all()]


@router.post("/users", response_model=UserOut, status_code=201)
def create_user(payload: UserCreate, admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == payload.email.lower()).first():
        raise HTTPException(400, "Email already registered.")
    u = User(full_name=payload.full_name, email=payload.email.lower(), password_hash=hash_password(payload.password), role=payload.role, phone=payload.phone)
    db.add(u)
    db.commit()
    db.refresh(u)
    log_audit(db, admin, "create", "user", u.id, f"{u.email} ({u.role})")
    return UserOut.model_validate(u)


@router.put("/users/{user_id}", response_model=UserOut)
def update_user(user_id: str, payload: UserUpdate, admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    u = db.get(User, user_id)
    if not u:
        raise HTTPException(404, "User not found.")
    for k, v in payload.model_dump(exclude_none=True).items():
        setattr(u, k, v)
    db.commit()
    db.refresh(u)
    log_audit(db, admin, "update", "user", u.id, u.email)
    return UserOut.model_validate(u)


@router.get("/audit-logs", response_model=list[AuditLogOut])
def list_audit_logs(limit: int = Query(default=100, le=300), admin: User = Depends(require_roles("admin", "sales_manager")), db: Session = Depends(get_db)):
    return [AuditLogOut.model_validate(a) for a in db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()]


@router.get("/settings/company", response_model=CompanySettingsOut)
def get_company_settings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cs = db.get(CompanySettings, 1)
    if not cs:
        cs = CompanySettings(id=1)
        db.add(cs)
        db.commit()
        db.refresh(cs)
    return CompanySettingsOut.model_validate(cs)


@router.put("/settings/company", response_model=CompanySettingsOut)
def update_company_settings(payload: CompanySettingsIn, admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    cs = db.get(CompanySettings, 1) or CompanySettings(id=1)
    for k, v in payload.model_dump().items():
        setattr(cs, k, v)
    db.add(cs)
    db.commit()
    db.refresh(cs)
    log_audit(db, admin, "update", "company_settings", "1", cs.company_name)
    return CompanySettingsOut.model_validate(cs)


# ---------------- API Keys ----------------
@router.get("/settings/api-keys")
def list_api_keys(admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    keys = db.query(ApiKey).order_by(ApiKey.created_at.desc()).all()
    return [
        {
            "id": k.id,
            "name": k.name,
            "key_prefix": k.key_prefix,
            "is_active": k.is_active,
            "created_at": k.created_at,
            "last_used_at": k.last_used_at,
        }
        for k in keys
    ]


@router.post("/settings/api-keys", status_code=201)
def create_api_key(payload: dict, admin: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    name = str(payload.get("name") or "").strip() or "Z-Operator Key"
    raw, prefix, key_hash = generate_api_key()
    record = ApiKey(name=name, key_prefix=prefix, key_hash=key_hash, user_id=admin.id, is_active=True)
    db.add(record)
    db.commit()
    db.refresh(record)
    log_audit(db, admin, "create", "api_key", record.id, f"{record.name} ({prefix}...)")
    return {
        "id": record.id,
        "name": record.name,
        "key_prefix": record.key_prefix,
        "api_key": raw,
        "is_active": record.is_active,
        "created_at": record.created_at,
    }


@router.delete("/settings/api-keys/{key_id}", status_code=204)
def revoke_api_key(
    key_id: str,
    permanent: bool = Query(default=False),
    admin: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    record = db.get(ApiKey, key_id)
    if not record:
        raise HTTPException(404, "API key not found.")
    if permanent:
        name = record.name
        db.delete(record)
        db.commit()
        log_audit(db, admin, "delete", "api_key", key_id, name)
    else:
        record.is_active = False
        db.commit()
        log_audit(db, admin, "revoke", "api_key", record.id, record.name)
