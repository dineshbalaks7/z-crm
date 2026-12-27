# Z-CRM — Meridian Cloud Systems

Standalone, full-stack Customer Relationship Management platform built to validate browser automation with Z-Operator. Contains zero LLM, AI, or LangGraph code.

## Architecture

- **Frontend (`frontend/`)**: React, TypeScript, Vite, Tailwind CSS v4, Lucide React, Recharts — Apple-inspired Liquid Glass UI with light/dark themes and responsive layouts.
- **Backend (`backend/`)**: Python, FastAPI, SQLAlchemy 2, Alembic config, JWT authentication with RBAC (`admin`, `sales_manager`, `sales_executive`), OpenPyXL Excel import/export, ReportLab quotation PDF export.
- **Database**: PostgreSQL (Neon ready) via `DATABASE_URL`, with SQLite default for local development (`sqlite:///./data/z_crm.db`).

## Local Setup

### Backend
```powershell
cd E:\Z-CRM\backend
pip install -r requirements.txt
copy .env.example .env
python -m uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```
Swagger docs: `http://127.0.0.1:8001/docs`

### Frontend
```powershell
cd E:\Z-CRM\frontend
npm install
npm run dev
```
App URL: `http://127.0.0.1:5174` (proxies `/api` to `:8001`).

## Demo Accounts (Seeded Automatically)

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@meridiancrm.demo` | `Admin@12345` |
| Sales Manager | `manager@meridiancrm.demo` | `Manager@12345` |
| Sales Executive | `exec@meridiancrm.demo` | `Exec@12345` |

Seeded dataset (`Random(42)`, idempotent): 100 customers, 150 enquiries, 100 leads (with duplicates & stale >7d), 50 opportunities, 40 quotations, 50 follow-ups (including overdue), 10 sales executives.

## Testing

```powershell
cd E:\Z-CRM\backend
python -m pytest -v --basetemp=.pytest_tmp
```

## Deployment (Vercel + Render + Neon)

1. **Neon**: Create a PostgreSQL database and copy the connection string as `DATABASE_URL`.
2. **Render**: Deploy using `render.yaml`, setting `DATABASE_URL`, `CORS_ORIGINS` (your Vercel URL), and `DEMO_ADMIN_PASSWORD`.
3. **Vercel**: Deploy `frontend/` (`vercel.json` handles SPA rewrites) and configure API proxy or `VITE_API_BASE_URL` if serving across origins.

## Z-Operator Demonstration Commands

1. "Open Z-CRM at http://127.0.0.1:5174, go to Enquiries, filter by Pending, and export an Excel report."
2. "Find high-priority enquiries that are unassigned."
3. "Create a new customer named Arun Kumar with email arun@example.com."
4. "Identify leads that have not been contacted in 7 days."
5. "Assign selected pending enquiries to a sales executive."
6. "Open Reports and generate the Monthly Sales Pipeline Excel report."
7. "Open Customers and upload an Excel file to import customer records."
8. "Open Leads and run duplicate detection."
9. "Schedule a follow-up call for tomorrow."
10. "Create a quotation for an existing customer and download the PDF."
11. "Open Follow-ups, filter by Overdue, and export the report."
12. "Update lead statuses after user approval."
