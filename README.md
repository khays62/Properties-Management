# OmniProperties

OmniProperties is a production-oriented property rental management MVP built
with Django, Django REST Framework, PostgreSQL, React, TypeScript, and Vite.
It supports property operations from unit setup and public listings through
applications, leases, maintenance, finance, and reporting.

> **Project status:** This repository contains working application features,
> but it is not a turnkey production deployment. See
> [implemented scope and limitations](docs/02-requirements-checklist.md) and
> the [VPS deployment guide](docs/13-deployment-guide.md).

## Contents

- [Features](#features)
- [Technology](#technology)
- [Business roles](#business-roles)
- [Quick start](#quick-start)
- [Validation](#validation)
- [Documentation](#documentation)
- [Security and deployment notes](#security-and-deployment-notes)
- [Contributing](#contributing)

## Features

- Property portfolios, rental units, team membership, and property-manager
  assignments.
- Public listings with availability/expiry dates, application email
  verification, applicant screening, and lease workflows.
- Tenant onboarding and password setup, lease renewal alerts, and maintenance
  tickets with activity and attachments.
- Monthly rent schedules and charges, security deposits, payment allocation,
  receipts, reversals, and charge-linked invoice issuance.
- User notifications, selected audit events, role-aware dashboards, and
  operational reports.

The application currently supports monthly rent scheduling only. It does not
include prorated first-month rent, automated late fees, itemized security
deposit deductions, or automatic deposit carry-forward on lease renewal.
Invoice issuance exists, but invoice list/detail API endpoints are not
registered. See the [requirements checklist](docs/02-requirements-checklist.md)
for the implementation boundaries.

## Technology

| Area | Stack |
| --- | --- |
| Frontend | React, TypeScript, Vite |
| Client state/forms | TanStack Query, Axios, React Hook Form, Zod |
| Backend | Python, Django, Django REST Framework |
| Authentication | Custom Django user, JWT access and refresh tokens |
| Database | PostgreSQL only |
| Production target | Linux VPS, Nginx, Gunicorn |
| API prefix | `/api/v1/` |
| Time handling | UTC timestamp storage with `Africa/Mogadishu` application timezone |

Node.js/npm is used for frontend dependencies and builds; it is not the
backend runtime. SQLite and alternative backend/database stacks are not
supported.

## Business roles

- **Owner** — manages owned properties and their teams.
- **Property Manager** — operates on properties with an active assignment.
- **Tenant** — accesses their own lease, finance, notification, and
  maintenance records.
- **Accountant** — handles finance and reporting for Owners with an active
  team membership.

Django superusers are system administrators, not a fifth business role.
Review the [permissions matrix](docs/03-permissions-matrix.md) for role and
data-scope details.

## Quick start

### Prerequisites

- Python 3.10+
- PostgreSQL
- Node.js and npm

### Backend

From the repository root, create a virtual environment and install the
development requirements:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements\development.txt
Copy-Item .env.example .env
```

Set `DJANGO_SECRET_KEY` and local PostgreSQL credentials in `backend/.env`.
Create the database named in that file, then run:

```powershell
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

`createsuperuser` creates a Django system administrator; it does not by itself
create a business Owner account. Use the supported account provisioning
workflow to create an Owner with the `OWNER` role.

### Frontend

In another terminal:

```powershell
cd frontend
npm ci
```

Create `frontend/.env.local`:

```dotenv
VITE_API_BASE_URL=/api/v1/
VITE_API_PROXY_TARGET=http://127.0.0.1:8000
```

Then start Vite:

```powershell
npm run dev
```

Open the local URL printed by Vite (normally
`http://127.0.0.1:5173`). The development server proxies API calls to Django.
The [installation guide](docs/11-installation-and-environment.md) covers
PostgreSQL setup, environment variables, email, and Linux/macOS shell
activation.

## Validation

From `backend/`:

```powershell
python manage.py check
python manage.py test
python manage.py makemigrations --check --dry-run
```

From `frontend/`:

```powershell
npm run test
npm run lint
npm run build
npm run test:e2e
```

The Playwright suite requires the API/frontend, a configured test environment,
and any test data/accounts expected by the tests. See
[Development Blueprint](docs/09-development-blueprint.md).

## Documentation

Start at the [documentation index](docs/README.md). Key references:

| Document | What it covers |
| --- | --- |
| [Project overview](docs/01-project-overview.md) | Purpose, stack, scope, and roles |
| [Requirements](docs/02-requirements-checklist.md) | Implemented behavior and explicit gaps |
| [Permissions](docs/03-permissions-matrix.md) | Role and record-level access |
| [Database design](docs/04-database-design.md) | Models, relationships, and constraints |
| [Business workflows](docs/05-workflows.md) | Current lifecycle behavior |
| [API contract](docs/06-api-contract.md) | API resource groups and actions |
| [System architecture](docs/10-system-architecture.md) | Runtime and application boundaries |
| [Installation](docs/11-installation-and-environment.md) | Local setup and environment configuration |
| [User guide](docs/12-user-guide.md) | Role-based day-to-day usage |
| [Deployment](docs/13-deployment-guide.md) | Linux VPS deployment guidance |
| [Heroku preparation](docs/16-heroku-deployment.md) | Heroku API and Vercel frontend preparation |
| [Security](docs/14-security.md) | Current controls, risks, and checklist |
| [Contributing](docs/15-contributing.md) | Engineering workflow and review checklist |

## Security and deployment notes

Do not commit `.env` files, production credentials, private keys, or applicant
data. `VITE_` environment values are compiled into browser assets and must not
contain secrets. Production requires HTTPS, a production email backend,
restricted CORS/hosts, PostgreSQL backups, and a durable media strategy.

The repository includes Linux VPS deployment guidance and a separate Heroku
preparation guide; neither environment has been deployed by this change. The
current audit-log query is role-gated but not portfolio-scoped; review this
exposure before production. See the [security guide](docs/14-security.md),
[VPS deployment guide](docs/13-deployment-guide.md), and
[Heroku preparation](docs/16-heroku-deployment.md).

## Contributing

Before changing a workflow, review the relevant service, selector, permission,
tests, and documentation. Keep business logic in backend services and add
focused tests for behavior changes. See [Contributing](docs/15-contributing.md).
