# Z-CRM Progress

- **Company**: Meridian Cloud Systems
- **Backend**: `E:\Z-CRM\backend` (FastAPI, SQLAlchemy 2, Alembic config, JWT + RBAC, OpenPyXL, ReportLab)
- **Frontend**: `E:\Z-CRM\frontend` (React 18, TypeScript, Vite, Tailwind CSS v4, Lucide React, Recharts, Liquid Glass light/dark UI)
- **Ports**: Backend `:8001`, Frontend `:5174` (isolated from Z-Operator `:8000` / `:5173`)

## Completed Phases
- Phase 1: Project setup, DB models, JWT auth + RBAC, seed data (`seed.py`), Liquid Glass UI design system (`Glass.tsx`, `AppShell.tsx`, `ThemeContext.tsx`, `AuthContext.tsx`, `ToastContext.tsx`).
- Phase 2: Customers (CRUD + Excel import), Enquiries (CRUD, filter/search/paginate, unassigned toggle, bulk update, Excel export), Leads (CRUD, stale >7d filter, duplicate detection, convert to customer).
- Phase 3: Sales Pipeline (drag-and-drop Kanban across 6 stages), Follow-ups (list & calendar views, overdue/upcoming/completed, overdue Excel export), Quotations (line items, live tax/discount/total, PDF export).
- Phase 4: Dashboard (KPIs, pipeline bar chart, monthly revenue area chart, upcoming follow-ups, recent activities), Reports (6 reports in Excel & CSV).
- Phase 5: Administration (Users, Audit Logs, Company Settings), deterministic seed data (100 customers, 150 enquiries, 100 leads, 50 opportunities, 40 quotations, 50 follow-ups, 10 sales executives).
- Phase 6: Deployment configs (`vercel.json`, `render.yaml`), `README.md`, backend integration tests (`tests/test_crm_api.py`).

## Decisions
- Password hashing uses stdlib `hashlib.scrypt` for Python 3.13 compatibility.
- Zero LLM/AI/LangGraph code inside Z-CRM.
- Semantic HTML, explicit labels, accessible custom `<Select>`, confirmation dialogs, and stable `data-testid` attributes for Z-Operator compatibility.
