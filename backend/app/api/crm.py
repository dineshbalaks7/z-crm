from __future__ import annotations

import io
from collections import Counter
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import StreamingResponse
from openpyxl import Workbook, load_workbook
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session

from app.core.audit import log_audit
from app.core.db import get_db
from app.core.security import get_current_user
from app.models import Customer, Enquiry, Lead, User
from app.schemas import (
    BulkStatusRequest,
    CustomerIn,
    CustomerOut,
    EnquiryIn,
    EnquiryOut,
    LeadIn,
    LeadOut,
)

router = APIRouter(prefix="/api", tags=["CRM Core"])


def _xlsx_response(headers: list[str], rows: list[list], filename: str) -> StreamingResponse:
    wb = Workbook()
    ws = wb.active
    ws.append(headers)
    for r in rows:
        ws.append([("'" + v if isinstance(v, str) and v.startswith(("=", "+", "-", "@")) else v) for v in r])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ---------------- Customers ----------------
@router.get("/customers")
def list_customers(
    q: str = "",
    priority: str = "",
    customer_type: str = "",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=200),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Customer)
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(or_(Customer.name.ilike(like), Customer.email.ilike(like), Customer.company.ilike(like)))
    if priority:
        query = query.filter(Customer.priority == priority)
    if customer_type:
        query = query.filter(Customer.customer_type == customer_type)
    total = query.count()
    items = query.order_by(Customer.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": [CustomerOut.model_validate(i) for i in items], "total": total, "page": page, "page_size": page_size}


@router.get("/customers/{customer_id}")
def get_customer_detail(customer_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cust = db.get(Customer, customer_id)
    if not cust:
        raise HTTPException(404, "Customer not found.")
    enqs = db.query(Enquiry).filter(Enquiry.customer_id == customer_id).all()
    leads = db.query(Lead).filter(Lead.customer_id == customer_id).all()
    return {"customer": CustomerOut.model_validate(cust), "enquiries": [EnquiryOut.model_validate(e) for e in enqs], "leads": [LeadOut.model_validate(l) for l in leads]}


@router.post("/customers", response_model=CustomerOut, status_code=status.HTTP_201_CREATED)
def create_customer(payload: CustomerIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cust = Customer(**payload.model_dump())
    if not cust.owner_id:
        cust.owner_id = user.id
    db.add(cust)
    db.commit()
    db.refresh(cust)
    log_audit(db, user, "create", "customer", cust.id, cust.name)
    return CustomerOut.model_validate(cust)


@router.put("/customers/{customer_id}", response_model=CustomerOut)
def update_customer(customer_id: str, payload: CustomerIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cust = db.get(Customer, customer_id)
    if not cust:
        raise HTTPException(404, "Customer not found.")
    for k, v in payload.model_dump().items():
        setattr(cust, k, v)
    db.commit()
    db.refresh(cust)
    log_audit(db, user, "update", "customer", cust.id, cust.name)
    return CustomerOut.model_validate(cust)


@router.delete("/customers/{customer_id}", status_code=204)
def delete_customer(customer_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    cust = db.get(Customer, customer_id)
    if not cust:
        raise HTTPException(404, "Customer not found.")
    db.delete(cust)
    db.commit()
    log_audit(db, user, "delete", "customer", customer_id, cust.name)


@router.post("/customers/import")
async def import_customers_excel(file: UploadFile = File(...), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    data = await file.read()
    if not file.filename or not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(400, "Only .xlsx files are supported.")
    wb = load_workbook(io.BytesIO(data), read_only=True, data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    wb.close()
    if len(rows) < 2:
        raise HTTPException(400, "Excel file has no data rows.")
    headers = [str(h or "").strip().lower() for h in rows[0]]
    created, skipped = 0, 0
    for raw in rows[1:]:
        row = {headers[i]: ("" if i >= len(raw) or raw[i] is None else str(raw[i]).strip()) for i in range(len(headers))}
        name = row.get("name") or row.get("customer name") or row.get("customer")
        email = row.get("email") or ""
        if not name or not email:
            skipped += 1
            continue
        if db.query(Customer).filter(Customer.email == email).first():
            skipped += 1
            continue
        db.add(Customer(name=name, email=email, phone=row.get("phone"), company=row.get("company"), city=row.get("city"), priority=row.get("priority") or "Medium", owner_id=user.id))
        created += 1
    db.commit()
    log_audit(db, user, "import", "customer", None, f"Imported {created}, skipped {skipped}")
    return {"created": created, "skipped": skipped}


# ---------------- Enquiries ----------------
@router.get("/enquiries")
def list_enquiries(
    q: str = "",
    status_filter: str = Query(default="", alias="status"),
    priority: str = "",
    unassigned_only: bool = False,
    sort_by: str = "created_at",
    sort_dir: str = "desc",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=200),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Enquiry)
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(or_(Enquiry.customer_name.ilike(like), Enquiry.email.ilike(like), Enquiry.code.ilike(like), Enquiry.company.ilike(like)))
    if status_filter:
        query = query.filter(Enquiry.status == status_filter)
    if priority:
        query = query.filter(Enquiry.priority == priority)
    if unassigned_only:
        query = query.filter(Enquiry.assigned_to_id.is_(None))
    col = getattr(Enquiry, sort_by, Enquiry.created_at)
    order_fn = asc if sort_dir == "asc" else desc
    total = query.count()
    items = query.order_by(order_fn(col)).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": [EnquiryOut.model_validate(i) for i in items], "total": total, "page": page, "page_size": page_size}


@router.get("/enquiries/export")
def export_enquiries_excel(
    status_filter: str = Query(default="", alias="status"),
    priority: str = "",
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Enquiry)
    if status_filter:
        query = query.filter(Enquiry.status == status_filter)
    if priority:
        query = query.filter(Enquiry.priority == priority)
    items = query.order_by(Enquiry.created_at.desc()).all()
    return _xlsx_response(
        ["Code", "Customer", "Email", "Phone", "Company", "Source", "Status", "Priority", "Value", "Assigned"],
        [[i.code, i.customer_name, i.email, i.phone or "", i.company or "", i.source, i.status, i.priority, i.estimated_value, i.assigned_to_id or "Unassigned"] for i in items],
        "zcrm_enquiries.xlsx",
    )


@router.post("/enquiries", response_model=EnquiryOut, status_code=201)
def create_enquiry(payload: EnquiryIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    count = db.query(Enquiry).count()
    enq = Enquiry(code=f"ENQ-{1001 + count}", **payload.model_dump())
    db.add(enq)
    db.commit()
    db.refresh(enq)
    log_audit(db, user, "create", "enquiry", enq.id, enq.code)
    return EnquiryOut.model_validate(enq)


@router.put("/enquiries/{enquiry_id}", response_model=EnquiryOut)
def update_enquiry(enquiry_id: str, payload: EnquiryIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    enq = db.get(Enquiry, enquiry_id)
    if not enq:
        raise HTTPException(404, "Enquiry not found.")
    for k, v in payload.model_dump().items():
        setattr(enq, k, v)
    db.commit()
    db.refresh(enq)
    log_audit(db, user, "update", "enquiry", enq.id, f"{enq.code} -> {enq.status}")
    return EnquiryOut.model_validate(enq)


@router.post("/enquiries/bulk-status")
def bulk_update_enquiries(payload: BulkStatusRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.query(Enquiry).filter(Enquiry.id.in_(payload.ids)).all()
    for item in items:
        item.status = payload.status
        if payload.assigned_to_id:
            item.assigned_to_id = payload.assigned_to_id
    db.commit()
    log_audit(db, user, "bulk_update", "enquiry", None, f"Updated {len(items)} enquiries to {payload.status}")
    return {"updated": len(items)}


@router.delete("/enquiries/{enquiry_id}", status_code=204)
def delete_enquiry(enquiry_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    enq = db.get(Enquiry, enquiry_id)
    if not enq:
        raise HTTPException(404, "Enquiry not found.")
    db.delete(enq)
    db.commit()
    log_audit(db, user, "delete", "enquiry", enquiry_id, enq.code)


# ---------------- Leads ----------------
@router.get("/leads")
def list_leads(
    q: str = "",
    status_filter: str = Query(default="", alias="status"),
    priority: str = "",
    stale_days: int = Query(default=0, ge=0),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=200),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Lead)
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(or_(Lead.name.ilike(like), Lead.email.ilike(like), Lead.code.ilike(like), Lead.company.ilike(like)))
    if status_filter:
        query = query.filter(Lead.status == status_filter)
    if priority:
        query = query.filter(Lead.priority == priority)
    if stale_days > 0:
        cutoff = datetime.now(timezone.utc) - timedelta(days=stale_days)
        query = query.filter(or_(Lead.last_contacted_at.is_(None), Lead.last_contacted_at < cutoff))
    total = query.count()
    items = query.order_by(Lead.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()
    return {"items": [LeadOut.model_validate(i) for i in items], "total": total, "page": page, "page_size": page_size}


@router.get("/leads/duplicates")
def find_duplicate_leads(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    all_leads = db.query(Lead).all()
    counts = Counter(l.email.strip().lower() for l in all_leads)
    dup_emails = {email for email, cnt in counts.items() if cnt > 1}
    dups = [LeadOut.model_validate(l) for l in all_leads if l.email.strip().lower() in dup_emails]
    return {"duplicate_emails": sorted(dup_emails), "items": dups}


@router.post("/leads", response_model=LeadOut, status_code=201)
def create_lead(payload: LeadIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    count = db.query(Lead).count()
    lead = Lead(code=f"LD-{2001 + count}", **payload.model_dump())
    db.add(lead)
    db.commit()
    db.refresh(lead)
    log_audit(db, user, "create", "lead", lead.id, lead.code)
    return LeadOut.model_validate(lead)


@router.put("/leads/{lead_id}", response_model=LeadOut)
def update_lead(lead_id: str, payload: LeadIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    lead = db.get(Lead, lead_id)
    if not lead:
        raise HTTPException(404, "Lead not found.")
    for k, v in payload.model_dump().items():
        setattr(lead, k, v)
    db.commit()
    db.refresh(lead)
    log_audit(db, user, "update", "lead", lead.id, f"{lead.code} -> {lead.status}")
    return LeadOut.model_validate(lead)


@router.post("/leads/{lead_id}/convert", response_model=CustomerOut)
def convert_lead_to_customer(lead_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    lead = db.get(Lead, lead_id)
    if not lead:
        raise HTTPException(404, "Lead not found.")
    cust = Customer(
        name=lead.name,
        email=lead.email,
        phone=lead.phone,
        company=lead.company,
        priority=lead.priority,
        owner_id=lead.assigned_to_id or user.id,
        notes=f"Converted from lead {lead.code}.",
    )
    db.add(cust)
    db.flush()
    lead.status = "Converted"
    lead.customer_id = cust.id
    db.commit()
    db.refresh(cust)
    log_audit(db, user, "convert", "lead", lead.id, f"Converted to customer {cust.id}")
    return CustomerOut.model_validate(cust)


@router.delete("/leads/{lead_id}", status_code=204)
def delete_lead(lead_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    lead = db.get(Lead, lead_id)
    if not lead:
        raise HTTPException(404, "Lead not found.")
    db.delete(lead)
    db.commit()
    log_audit(db, user, "delete", "lead", lead_id, lead.code)
