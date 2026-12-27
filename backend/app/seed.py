"""Deterministic realistic seed for Meridian Cloud Systems."""

from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone

from app.core.config import get_settings
from app.core.db import Base, SessionLocal, _make_engine, engine
from app.core.security import hash_password
from app.models import (
    AuditLog,
    CompanySettings,
    Customer,
    Enquiry,
    FollowUp,
    Lead,
    Opportunity,
    Quotation,
    User,
)

FIRST = ["Aarav", "Priya", "Rohan", "Ananya", "Vikram", "Meera", "Kabir", "Sofia", "Liam", "Neha", "Arjun", "Kavya", "Daniel", "Diya", "Ethan", "Riya", "Noah", "Sneha", "Lucas", "Ishaan"]
LAST = ["Nair", "Sharma", "Patel", "Iyer", "Verma", "Menon", "Gupta", "Reddy", "Brooks", "Carter", "Kim", "Rao", "Kapoor", "Joshi", "Lin", "Bose", "Desai", "Sinha", "Weber", "Mehta"]
COMPANIES = ["Vertex Logistics", "Helios FinTech", "Northstar Health", "Orion Retail", "Cobalt Energy", "Pinnacle Manufacturing", "Atlas EduTech", "Horizon Media", "Pulse Biotech", "Summit Foods", "ClearWave Telecom", "Silverline Realty"]
SOURCES = ["Website", "Referral", "LinkedIn", "Trade Show", "Partner", "Cold Outreach"]
INDUSTRIES = ["Logistics", "FinTech", "Healthcare", "Retail", "Energy", "Manufacturing", "SaaS", "Education"]
CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune", "Singapore", "London"]
ENQ_STATUSES = ["Pending", "Contacted", "Qualified", "Converted", "Closed"]
LEAD_STATUSES = ["New", "Contacted", "Qualified", "Converted", "Lost"]
PRIORITIES = ["Low", "Medium", "High", "Urgent"]
STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Q_STATUSES = ["Draft", "Sent", "Accepted", "Rejected"]


def seed_database(force: bool = False) -> None:
    cfg = get_settings()
    if cfg.database_url_unpooled and cfg.database_url_unpooled.strip():
        ddl_engine = _make_engine(cfg.database_url_unpooled)
        try:
            Base.metadata.create_all(bind=ddl_engine)
        finally:
            ddl_engine.dispose()
    else:
        Base.metadata.create_all(bind=engine)
    rng = random.Random(42)
    now = datetime.now(timezone.utc)

    with SessionLocal() as db:
        if not force and db.query(User).count() > 0:
            return

        if not db.get(CompanySettings, 1):
            db.add(CompanySettings(id=1))

        # 1. Demo role accounts + 10 sales executives
        admin = User(
            full_name="Aarav Mehta",
            email=cfg.demo_admin_email,
            password_hash=hash_password(cfg.demo_admin_password),
            role="admin",
            phone="+91-9800000001",
        )
        manager = User(
            full_name="Priya Kapoor",
            email=cfg.demo_manager_email,
            password_hash=hash_password(cfg.demo_manager_password),
            role="sales_manager",
            phone="+91-9800000002",
        )
        exec_main = User(
            full_name="Rohan Nair",
            email=cfg.demo_exec_email,
            password_hash=hash_password(cfg.demo_exec_password),
            role="sales_executive",
            phone="+91-9800000003",
        )
        db.add_all([admin, manager, exec_main])

        execs = [exec_main]
        for i in range(9):
            fn, ln = FIRST[(i + 3) % len(FIRST)], LAST[(i + 5) % len(LAST)]
            u = User(
                full_name=f"{fn} {ln}",
                email=f"{fn.lower()}.{ln.lower()}{i+1}@meridiancrm.demo",
                password_hash=hash_password(cfg.demo_exec_password),
                role="sales_executive",
                phone=f"+91-98000001{i:02d}",
            )
            db.add(u)
            execs.append(u)
        db.commit()
        exec_ids = [u.id for u in execs]

        # 2. 100 Customers
        customers: list[Customer] = []
        for i in range(100):
            fn, ln = FIRST[i % len(FIRST)], LAST[(i * 3) % len(LAST)]
            comp = COMPANIES[i % len(COMPANIES)]
            days_ago = rng.randint(1, 180)
            c = Customer(
                name=f"{fn} {ln}" if i % 4 == 0 else f"{comp} — {fn} {ln}",
                customer_type="individual" if i % 4 == 0 else "company",
                email=f"{fn.lower()}.{ln.lower()}.{i+1}@example.com",
                phone=f"+91-99{i:08d}",
                company=comp,
                address=f"{100 + i} Business Park Road",
                city=CITIES[i % len(CITIES)],
                country="India" if i % 5 != 0 else "Singapore",
                industry=INDUSTRIES[i % len(INDUSTRIES)],
                priority=PRIORITIES[i % len(PRIORITIES)],
                owner_id=exec_ids[i % len(exec_ids)],
                notes="Key enterprise account." if i % 5 == 0 else "",
                created_at=now - timedelta(days=days_ago),
            )
            db.add(c)
            customers.append(c)
        db.commit()

        # 3. 150 Enquiries (mix of statuses, priorities, unassigned high-priority)
        for i in range(150):
            fn, ln = FIRST[(i * 7) % len(FIRST)], LAST[(i * 5) % len(LAST)]
            st = "Pending" if i < 42 else ENQ_STATUSES[i % len(ENQ_STATUSES)]
            pr = "High" if i < 20 else PRIORITIES[i % len(PRIORITIES)]
            # First 12 high-priority Pending enquiries left unassigned for Z-Operator demos!
            assigned = None if i < 12 else exec_ids[i % len(exec_ids)]
            db.add(
                Enquiry(
                    code=f"ENQ-{1001 + i}",
                    customer_name=f"{fn} {ln}",
                    email=f"enq.{fn.lower()}.{i+1}@example.com",
                    phone=f"+91-97{i:08d}",
                    company=COMPANIES[i % len(COMPANIES)],
                    source=SOURCES[i % len(SOURCES)],
                    requirements=f"Enterprise CRM & analytics deployment for {10 + (i % 9) * 15} seats.",
                    estimated_value=float(rng.randint(5, 95) * 1000),
                    status=st,
                    priority=pr,
                    assigned_to_id=assigned,
                    customer_id=customers[i % len(customers)].id if st in {"Qualified", "Converted"} else None,
                    created_at=now - timedelta(days=rng.randint(0, 175)),
                )
            )
        db.commit()

        # 4. 100 Leads (including intentional duplicates & uncontacted >7 days!)
        for i in range(100):
            if i in {95, 96, 97}:  # intentional duplicate emails/names
                fn, ln, email = "Priya", "Nair", "duplicate.lead1@example.com"
            elif i == 0:
                fn, ln, email = "Priya", "Nair", "duplicate.lead1@example.com"
            else:
                fn, ln = FIRST[(i * 2) % len(FIRST)], LAST[(i * 4) % len(LAST)]
                email = f"lead.{fn.lower()}.{i+1}@example.com"
            uncontacted_old = i < 18
            last_contact = None if uncontacted_old else now - timedelta(days=rng.randint(1, 20))
            db.add(
                Lead(
                    code=f"LD-{2001 + i}",
                    name=f"{fn} {ln}",
                    email=email,
                    phone=f"+91-96{i:08d}",
                    company=COMPANIES[i % len(COMPANIES)],
                    source=SOURCES[i % len(SOURCES)],
                    estimated_value=float(rng.randint(8, 120) * 1000),
                    status="New" if i < 25 else LEAD_STATUSES[i % len(LEAD_STATUSES)],
                    priority="High" if i < 15 else PRIORITIES[i % len(PRIORITIES)],
                    assigned_to_id=exec_ids[i % len(exec_ids)],
                    last_contacted_at=last_contact,
                    created_at=now - timedelta(days=rng.randint(8, 165) if uncontacted_old else rng.randint(1, 165)),
                )
            )
        db.commit()

        # 5. 50 Sales Opportunities
        for i in range(50):
            cust = customers[i % len(customers)]
            stage = STAGES[i % len(STAGES)]
            prob = {"New": 15, "Qualified": 35, "Proposal": 55, "Negotiation": 75, "Won": 100, "Lost": 0}[stage]
            db.add(
                Opportunity(
                    title=f"{cust.company} Annual Expansion #{i+1}",
                    customer_id=cust.id,
                    customer_name=cust.name,
                    stage=stage,
                    expected_revenue=float(rng.randint(15, 220) * 1000),
                    expected_close_date=now + timedelta(days=rng.randint(-30, 60)),
                    assigned_to_id=exec_ids[i % len(exec_ids)],
                    probability=prob,
                    created_at=now - timedelta(days=rng.randint(2, 160)),
                )
            )
        db.commit()

        # 6. 40 Quotations
        for i in range(40):
            cust = customers[i % len(customers)]
            items = [
                {"description": "Meridian Cloud Platform License", "quantity": 10 + (i % 5) * 5, "unit_price": 120.0},
                {"description": "Onboarding & Data Migration", "quantity": 1, "unit_price": 2500.0},
            ]
            subtotal = sum(x["quantity"] * x["unit_price"] for x in items)
            disc = float(rng.choice([0, 5, 10]))
            tax = 18.0
            total = round(subtotal * (1 - disc / 100) * (1 + tax / 100), 2)
            db.add(
                Quotation(
                    quote_number=f"QT-{3001 + i}",
                    customer_id=cust.id,
                    customer_name=cust.name,
                    items_json=items,
                    subtotal=subtotal,
                    discount_pct=disc,
                    tax_pct=tax,
                    total=total,
                    status=Q_STATUSES[i % len(Q_STATUSES)],
                    valid_until=now + timedelta(days=30),
                    owner_id=exec_ids[i % len(exec_ids)],
                    created_at=now - timedelta(days=rng.randint(1, 150)),
                )
            )
        db.commit()

        # 7. 50 Follow-ups (including 15 overdue!)
        for i in range(50):
            overdue = i < 15
            done = 15 <= i < 28
            due = now - timedelta(days=rng.randint(1, 12)) if overdue else now + timedelta(days=rng.randint(1, 21))
            cust = customers[i % len(customers)]
            db.add(
                FollowUp(
                    title=f"Follow-up with {cust.name}",
                    activity_type=["Call", "Meeting", "Email", "Demo"][i % 4],
                    related_type="Customer",
                    related_id=cust.id,
                    related_name=cust.name,
                    assigned_to_id=exec_ids[i % len(exec_ids)],
                    due_at=due,
                    status="Completed" if done else "Upcoming",
                    notes="Discuss pricing and rollout schedule.",
                )
            )
        db.commit()

        db.add(
            AuditLog(
                user_id=admin.id,
                user_email=admin.email,
                action="seed",
                entity_type="system",
                details="Seeded Meridian Cloud Systems demo dataset (100 customers, 150 enquiries, 100 leads, 50 opportunities, 40 quotations, 50 follow-ups, 10 sales executives).",
            )
        )
        db.commit()


if __name__ == "__main__":
    seed_database()
    print("Z-CRM demo data seeded.")
