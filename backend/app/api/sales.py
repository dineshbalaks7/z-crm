from __future__ import annotations

import io
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from sqlalchemy.orm import Session

from app.core.audit import log_audit
from app.core.db import get_db
from app.core.security import get_current_user
from app.models import FollowUp, Opportunity, Quotation, User
from app.schemas import FollowUpIn, FollowUpOut, OpportunityIn, OpportunityOut, QuotationIn, QuotationOut

router = APIRouter(prefix="/api", tags=["Sales & Quotations"])


# ---------------- Opportunities (Pipeline) ----------------
@router.get("/opportunities", response_model=list[OpportunityOut])
def list_opportunities(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = db.query(Opportunity).order_by(Opportunity.created_at.desc()).all()
    return [OpportunityOut.model_validate(i) for i in items]


@router.post("/opportunities", response_model=OpportunityOut, status_code=201)
def create_opportunity(payload: OpportunityIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    opp = Opportunity(**payload.model_dump())
    db.add(opp)
    db.commit()
    db.refresh(opp)
    log_audit(db, user, "create", "opportunity", opp.id, opp.title)
    return OpportunityOut.model_validate(opp)


@router.patch("/opportunities/{opp_id}/stage", response_model=OpportunityOut)
def move_opportunity_stage(opp_id: str, stage: str = Query(...), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    allowed = {"New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"}
    if stage not in allowed:
        raise HTTPException(400, f"Invalid stage '{stage}'.")
    opp = db.get(Opportunity, opp_id)
    if not opp:
        raise HTTPException(404, "Opportunity not found.")
    opp.stage = stage
    opp.probability = {"New": 15, "Qualified": 35, "Proposal": 55, "Negotiation": 75, "Won": 100, "Lost": 0}[stage]
    db.commit()
    db.refresh(opp)
    log_audit(db, user, "stage_change", "opportunity", opp.id, f"Moved to {stage}")
    return OpportunityOut.model_validate(opp)


@router.delete("/opportunities/{opp_id}", status_code=204)
def delete_opportunity(opp_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    opp = db.get(Opportunity, opp_id)
    if not opp:
        raise HTTPException(404, "Opportunity not found.")
    db.delete(opp)
    db.commit()


# ---------------- Follow-ups ----------------
@router.get("/follow-ups", response_model=list[FollowUpOut])
def list_follow_ups(
    bucket: str = Query(default="all"),  # all | upcoming | overdue | completed
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    now = datetime.now(timezone.utc)
    items = db.query(FollowUp).order_by(FollowUp.due_at.asc()).all()
    out = []
    for i in items:
        due = i.due_at if i.due_at.tzinfo else i.due_at.replace(tzinfo=timezone.utc)
        if bucket == "overdue" and not (i.status == "Upcoming" and due < now):
            continue
        if bucket == "upcoming" and not (i.status == "Upcoming" and due >= now):
            continue
        if bucket == "completed" and i.status != "Completed":
            continue
        out.append(FollowUpOut.model_validate(i))
    return out


@router.post("/follow-ups", response_model=FollowUpOut, status_code=201)
def create_follow_up(payload: FollowUpIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    fu = FollowUp(**payload.model_dump())
    db.add(fu)
    db.commit()
    db.refresh(fu)
    log_audit(db, user, "create", "follow_up", fu.id, fu.title)
    return FollowUpOut.model_validate(fu)


@router.patch("/follow-ups/{fu_id}/status", response_model=FollowUpOut)
def update_follow_up_status(fu_id: str, status: str = Query(...), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    fu = db.get(FollowUp, fu_id)
    if not fu:
        raise HTTPException(404, "Follow-up not found.")
    fu.status = status
    db.commit()
    db.refresh(fu)
    return FollowUpOut.model_validate(fu)


@router.delete("/follow-ups/{fu_id}", status_code=204)
def delete_follow_up(fu_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    fu = db.get(FollowUp, fu_id)
    if not fu:
        raise HTTPException(404, "Follow-up not found.")
    db.delete(fu)
    db.commit()


# ---------------- Quotations ----------------
def _calc_totals(items: list[dict], discount_pct: float, tax_pct: float) -> tuple[float, float]:
    subtotal = sum(float(i["quantity"]) * float(i["unit_price"]) for i in items)
    total = round(subtotal * (1 - discount_pct / 100.0) * (1 + tax_pct / 100.0), 2)
    return round(subtotal, 2), total


@router.get("/quotations", response_model=list[QuotationOut])
def list_quotations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return [QuotationOut.model_validate(q) for q in db.query(Quotation).order_by(Quotation.created_at.desc()).all()]


@router.post("/quotations", response_model=QuotationOut, status_code=201)
def create_quotation(payload: QuotationIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = [i.model_dump() for i in payload.items]
    subtotal, total = _calc_totals(items, payload.discount_pct, payload.tax_pct)
    q = Quotation(
        quote_number=f"QT-{3001 + db.query(Quotation).count()}",
        customer_id=payload.customer_id,
        customer_name=payload.customer_name,
        items_json=items,
        subtotal=subtotal,
        discount_pct=payload.discount_pct,
        tax_pct=payload.tax_pct,
        total=total,
        status=payload.status,
        valid_until=payload.valid_until,
        owner_id=user.id,
        notes=payload.notes,
    )
    db.add(q)
    db.commit()
    db.refresh(q)
    log_audit(db, user, "create", "quotation", q.id, f"{q.quote_number} (${q.total})")
    return QuotationOut.model_validate(q)


@router.patch("/quotations/{quote_id}/status", response_model=QuotationOut)
def update_quotation_status(quote_id: str, status: str = Query(...), user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.get(Quotation, quote_id)
    if not q:
        raise HTTPException(404, "Quotation not found.")
    q.status = status
    db.commit()
    db.refresh(q)
    return QuotationOut.model_validate(q)


@router.get("/quotations/{quote_id}/pdf")
def export_quotation_pdf(quote_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = db.get(Quotation, quote_id)
    if not q:
        raise HTTPException(404, "Quotation not found.")
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    y = 790
    c.setFont("Helvetica-Bold", 18)
    c.drawString(50, y, "Meridian Cloud Systems — Quotation")
    y -= 30
    c.setFont("Helvetica", 11)
    c.drawString(50, y, f"Quote #: {q.quote_number}   |   Status: {q.status}   |   Customer: {q.customer_name}")
    y -= 30
    c.setFont("Helvetica-Bold", 11)
    c.drawString(50, y, "Description")
    c.drawString(330, y, "Qty")
    c.drawString(390, y, "Unit Price")
    c.drawString(480, y, "Line Total")
    y -= 18
    c.setFont("Helvetica", 10)
    for item in q.items_json or []:
        lt = float(item["quantity"]) * float(item["unit_price"])
        c.drawString(50, y, str(item["description"])[:45])
        c.drawString(330, y, str(item["quantity"]))
        c.drawString(390, y, f"${float(item['unit_price']):,.2f}")
        c.drawString(480, y, f"${lt:,.2f}")
        y -= 16
    y -= 16
    c.setFont("Helvetica-Bold", 11)
    c.drawString(350, y, f"Subtotal: ${q.subtotal:,.2f}")
    y -= 16
    c.drawString(350, y, f"Discount: {q.discount_pct}%   |   Tax: {q.tax_pct}%")
    y -= 18
    c.drawString(350, y, f"Total: ${q.total:,.2f}")
    c.save()
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{q.quote_number}.pdf"'})
