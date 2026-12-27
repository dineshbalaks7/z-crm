import io
import os
import sys
from pathlib import Path

import openpyxl
import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

os.environ["DATABASE_URL"] = "sqlite:///./data/test_zcrm.db"

from app.main import app  # noqa: E402
from app.core.db import Base, engine  # noqa: E402
from app.seed import seed_database  # noqa: E402


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    seed_database()
    with TestClient(app) as c:
        yield c


def auth_headers(client: TestClient, email: str = "admin@meridiancrm.demo", password: str = "Admin@12345"):
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_auth_and_me(client):
    headers = auth_headers(client)
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["role"] == "admin"

    bad = client.post("/api/auth/login", json={"email": "admin@meridiancrm.demo", "password": "wrong"})
    assert bad.status_code == 401


def test_dashboard_summary(client):
    headers = auth_headers(client)
    r = client.get("/api/dashboard/summary", headers=headers)
    assert r.status_code == 200
    data = r.json()
    assert data["total_customers"] >= 100
    assert data["total_leads"] >= 100


def test_customers_crud_and_excel_import(client):
    headers = auth_headers(client)
    created = client.post(
        "/api/customers",
        headers=headers,
        json={"name": "Arun Kumar", "email": "arun.test@example.com", "company": "TestCorp"},
    )
    assert created.status_code == 201, created.text
    cid = created.json()["id"]

    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(["name", "email", "phone", "company"])
    ws.append(["Excel Import One", "excel.one@example.com", "555-0101", "Import LLC"])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)
    imp = client.post(
        "/api/customers/import",
        headers=headers,
        files={"file": ("customers.xlsx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert imp.status_code == 200, imp.text
    assert imp.json()["created"] >= 1

    del_res = client.delete(f"/api/customers/{cid}", headers=headers)
    assert del_res.status_code == 204


def test_enquiries_filter_bulk_and_export(client):
    headers = auth_headers(client)
    r = client.get("/api/enquiries?status=Pending&page=1&page_size=10", headers=headers)
    assert r.status_code == 200
    items = r.json()["items"]
    assert len(items) > 0

    exp = client.get("/api/enquiries/export?status=Pending", headers=headers)
    assert exp.status_code == 200
    assert len(exp.content) > 500


def test_leads_duplicates_and_convert(client):
    headers = auth_headers(client)
    dup = client.get("/api/leads/duplicates", headers=headers)
    assert dup.status_code == 200
    assert len(dup.json()["items"]) >= 1

    lead = client.post(
        "/api/leads",
        headers=headers,
        json={"name": "Convert Me", "email": "convert.me@example.com", "company": "ConvCo"},
    )
    assert lead.status_code == 201, lead.text
    lid = lead.json()["id"]

    conv = client.post(f"/api/leads/{lid}/convert", headers=headers)
    assert conv.status_code == 200, conv.text


def test_followups_and_quotations_pdf(client):
    headers = auth_headers(client)
    fu = client.get("/api/follow-ups?bucket=overdue", headers=headers)
    assert fu.status_code == 200
    assert len(fu.json()) >= 1

    q = client.post(
        "/api/quotations",
        headers=headers,
        json={
            "customer_name": "Acme Corp",
            "status": "Draft",
            "tax_pct": 10,
            "discount_pct": 0,
            "items": [{"description": "Cloud Suite", "quantity": 2, "unit_price": 500}],
        },
    )
    assert q.status_code == 201, q.text
    qid = q.json()["id"]
    assert q.json()["total"] == 1100.0

    pdf = client.get(f"/api/quotations/{qid}/pdf", headers=headers)
    assert pdf.status_code == 200
    assert pdf.content[:4] == b"%PDF"


def test_reports_csv_and_rbac(client):
    admin_h = auth_headers(client)
    rep = client.get("/api/reports/export?report_type=pending_enquiries&fmt=csv", headers=admin_h)
    assert rep.status_code == 200
    assert b"Customer" in rep.content or len(rep.content) > 50

    exec_h = auth_headers(client, "exec@meridiancrm.demo", "Exec@12345")
    denied = client.get("/api/audit-logs", headers=exec_h)
    assert denied.status_code == 403
