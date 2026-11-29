# 01 - Project Overview

## Contents

- [Purpose](#purpose)
- [Product scope](#product-scope)
- [Technology and runtime](#technology-and-runtime)
- [Business roles](#business-roles)
- [Architecture](#architecture)
- [Source map](#source-map)

## Purpose

OmniProperties is a property rental management MVP for owners and their
operating teams. It provides one system of record for rental properties,
units, public listings, applicants, leases, tenants, maintenance work, rent
charges, payments, deposits, and operational reporting.

The repository contains an implemented full-stack application, not only a
scaffold. This document describes the code currently present; it does not
claim that every possible property-management workflow is implemented.

## Product scope

- Manage property portfolios, units, and property-team assignments.
- Publish units as dated public rental listings and accept applications.
- Verify applicant email before application submission; review applications
  and record screening results.
- Create, approve, activate, renew, terminate, and expire leases.
- Manage tenant accounts and time-limited password setup.
- Track maintenance requests, assignments, activity, and attachments.
- Maintain security-deposit records and refunds/forfeitures.
- Create monthly rent schedules and charges, record and allocate payments,
  issue receipts, and reverse payments while preserving history.
- Notify users about relevant workflow events and show renewal alerts.
- Provide role-scoped dashboards and occupancy, finance, lease, and
  maintenance reports.
- Maintain append-only audit events for selected sensitive operations.

## Technology and runtime

| Layer | Implementation |
| --- | --- |
| Browser application | React 18, TypeScript, Vite |
| Client data and forms | TanStack Query, Axios, React Hook Form, Zod |
| API | Django 5, Django REST Framework |
| Authentication | Custom email-based Django user and JWT access/refresh tokens |
| Database | PostgreSQL |
| Production target | Linux VPS, Nginx reverse proxy, Gunicorn WSGI server |
| API namespace | `/api/v1/` |
| Time | `USE_TZ=True`; timezone-aware instants stored in UTC; configured app timezone defaults to `Africa/Mogadishu` |

The frontend formats dates for the configured local product experience. A
date-only business value (for example a lease start date) should not be
treated as a UTC timestamp.

## Business roles

1. **Owner** — owns properties, manages property teams, and oversees the
   complete operational and financial workflows for those properties.
2. **Property Manager** — operates only on properties with an active
   assignment.
3. **Tenant** — sees their own lease, finance, notification, and maintenance
   information and can submit eligible maintenance requests.
4. **Accountant** — performs finance actions and views reporting data for the
   owner or owners with whom they have an active `TeamMembership`.

A Django superuser is a system administrator, not an additional business
role. API access still follows each endpoint's authentication, role, and
object-scope rules.

## Architecture

The backend is organized into domain apps. Within each app, the implementation
uses models for persistence, serializers for API validation/representation,
permission classes for role checks, selectors for read/query scope, services
for business workflows, views/viewsets for HTTP handling, and tests.
Transactional or multi-step workflows belong in services rather than in
views, serializers, signals, or model `save()` methods.

The frontend is feature-oriented. Feature pages use feature hooks and API
clients, typed request/response models, shared components, and React Query
cache invalidation. Authentication is held in the app auth context and sent
through the shared Axios client.

## Source map

```text
backend/
  apps/          Domain applications
  common/        Active shared backend primitives
  config/        Settings and API root URLs
  requirements/  Base, development, and production dependencies
  shared/        Shared-package scaffolding
  tests/         Cross-app test package
frontend/
  src/app/       Authentication context and route guards
  src/components/Reusable UI and layout components
  src/features/  Domain feature modules
  src/layouts/   Application shell and navigation
  src/pages/     Login, password setup, and authorization pages
  src/routes/    Guest/authenticated/role route helpers
  src/services/  Shared API and token handling
  src/styles/   Design tokens and global/component styling
  tests/e2e/    Playwright browser workflows
docs/             Project documentation
```

For the detailed source tree and setup, see
[09 - Development Blueprint](09-development-blueprint.md).
