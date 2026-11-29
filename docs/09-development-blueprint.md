# 09 - Development Blueprint

This guide is the developer-facing source map and command reference. For
installation steps, use [11 - Installation and Environment](11-installation-and-environment.md).
For server operations, use [13 - Deployment Guide](13-deployment-guide.md).

## Contents

- [Repository structure](#repository-structure)
- [Backend domain layout](#backend-domain-layout)
- [Frontend feature layout](#frontend-feature-layout)
- [Development commands](#development-commands)
- [Background operations](#background-operations)
- [Change workflow](#change-workflow)

## Repository structure

```text
.
├── .github/
│   └── copilot-instructions.md
├── backend/
│   ├── apps/
│   │   ├── accounts/
│   │   ├── applications/     # Applicant, application, verification, screening
│   │   ├── audit/
│   │   ├── finance/
│   │   ├── leases/           # Tenant, lease, renewal alerts
│   │   ├── listings/
│   │   ├── maintenance/
│   │   ├── notifications/
│   │   ├── properties/
│   │   ├── reports/
│   │   └── screenings/       # Placeholder package; not a Django app
│   ├── common/               # Active shared models and utilities
│   ├── config/
│   │   ├── settings/
│   │   ├── health.py
│   │   ├── urls.py
│   │   ├── asgi.py
│   │   └── wsgi.py
│   ├── requirements/
│   ├── shared/               # Package scaffolding
│   ├── tests/
│   ├── .env.example
│   └── manage.py
├── docs/
│   ├── README.md
│   └── numbered project guides
├── frontend/
│   ├── src/
│   │   ├── app/              # Authentication provider and route guards
│   │   ├── assets/
│   │   ├── components/       # Shared UI, forms, data, feedback, overlays
│   │   ├── constants/
│   │   ├── features/         # Domain feature modules
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── styles/
│   │   ├── test/
│   │   ├── types/
│   │   └── utils/
│   ├── tests/e2e/
│   ├── package.json
│   └── playwright.config.ts
├── .env.example
├── .gitignore
└── README.md
```

The backend `apps/screenings/` and `shared/` folders currently contain
scaffolding only. Screening models, serializers, services, routes, and tests
are part of the `applications` app. Shared backend implementations currently
live in `common/`.

## Backend domain layout

Installed Django apps are `accounts`, `properties`, `listings`,
`applications`, `leases`, `finance`, `maintenance`, `notifications`, `audit`,
and `reports`. A typical domain app may contain:

| Module | Responsibility |
| --- | --- |
| `models.py` | Persistent entities, fields, relations, and database constraints |
| `serializers.py` | API input validation and response representation |
| `permissions/` | Role and object-level authorization |
| `selectors/` | Read queries and caller-specific data scope |
| `services/` | Transactional business workflows and side effects |
| `views.py` and `urls.py` | HTTP methods, routing, and service orchestration |
| `tests/` | Model/API/service workflow coverage |
| `migrations/` | Versioned PostgreSQL schema changes |

Not every app needs every module. Follow existing patterns and keep
multi-record workflows in services rather than views, serializers, signals,
or model `save()` methods.

## Frontend feature layout

`frontend/src/features/<feature>/` groups feature API clients, hooks, pages,
components, types/schemas, and tests. Current areas include authentication,
profile, team, properties, units, listings, marketplace, applications,
screenings, leases, renewals, finance, rent, deposits, payments, maintenance,
notifications, dashboard, reports, and cross-feature workflows.

Cross-feature components live in `src/components/`; shared Axios/token logic
is in `src/services/`; app route/authentication composition is in `src/app/`
and `src/routes/`; design tokens and global CSS are in `src/styles/`.

## Development commands

Backend commands run from `backend/`:

```powershell
python manage.py check
python manage.py test
python manage.py makemigrations --check --dry-run
python manage.py migrate
```

Frontend commands run from `frontend/`:

```powershell
npm run test
npm run lint
npm run build
npm run preview
npm run test:e2e
```

End-to-end tests use Playwright Chromium and `E2E_BASE_URL`, defaulting to
`http://127.0.0.1:5173`. They require a running app/API and any test accounts
and data expected by the tests.

## Background operations

### Listing expiration

`python manage.py expire_listings` transitions due listings and releases a
Unit when the service rules allow. Public reads and application submission
also enforce `expires_at` immediately. Production must schedule this command
at least once per minute; see the [Deployment Guide](13-deployment-guide.md).

### Renewal alerts and rent charges

Renewal alerts can be generated through `RenewalService.generate_renewal_alerts()`,
but no management command or scheduler is shipped for that service. Monthly
rent schedules do not create charges automatically; a user or an operational
integration must request charge generation for the target month/year.

## Change workflow

1. Read the relevant model, serializer, permission, selector, service, view,
   route, and tests before editing.
2. Keep the change within the requested domain; preserve existing
   authorization and transactional behavior.
3. Add/update migrations when database schema changes.
4. Add focused regression tests for changed behavior.
5. Update the README or related docs when user-facing behavior, setup, API, or
   operations change.
6. Run the smallest relevant checks, then broader validation when needed.

See [15 - Contributing](15-contributing.md) for the full contribution
checklist.
