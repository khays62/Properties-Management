# System Architecture

This document describes the current application boundaries and the intended
runtime topology. The topology is a design target; deployment configuration
is not included in the repository.

## Contents

- [Architecture at a glance](#architecture-at-a-glance)
- [Runtime topology](#runtime-topology)
- [Backend request flow](#backend-request-flow)
- [Backend application boundaries](#backend-application-boundaries)
- [Frontend architecture](#frontend-architecture)
- [Cross-cutting concerns](#cross-cutting-concerns)
- [Operational dependencies and gaps](#operational-dependencies-and-gaps)

## Architecture at a glance

```mermaid
flowchart LR
    Browser[React and TypeScript SPA]
    Edge[Nginx reverse proxy]
    API[Gunicorn]
    Django[Django and DRF]
    DB[(PostgreSQL)]
    Mail[Configured email backend]
    Ops[Linux scheduler]

    Browser -->|HTTPS, /api/v1/, JWT| Edge
    Edge -->|API and admin| API
    Edge -->|Built frontend assets| Browser
    API --> Django
    Django --> DB
    Django --> Mail
    Ops -->|expire_listings command| Django
```

In local development the browser uses the Vite development server and its
`/api` proxy talks directly to Django. Nginx/Gunicorn are the intended
production path; no reverse-proxy or process-supervisor configuration is
currently supplied.

## Runtime topology

| Component | Responsibility |
| --- | --- |
| React SPA | Role-aware screens, forms, client-side navigation, and public marketplace. |
| Vite | Frontend development server and production asset build. |
| Django REST Framework | Versioned HTTP API, validation, authentication, and permissions. |
| Gunicorn | WSGI application server in the Linux VPS target architecture. |
| Nginx | HTTPS edge, static SPA delivery, and reverse proxy in production. |
| PostgreSQL | Persistent application data; only supported database backend. |
| Email backend | OTP, invitation, and tenant password-setup messages. |
| External scheduler | Runs listing expiry command; renewal-alert scheduling still needs an operational integration. |

## Backend request flow

For an authenticated API operation, the expected path is:

1. **URL routing** dispatches the request to a view or ViewSet action.
2. **Authentication** resolves the JWT bearer token to a custom `User`.
3. **Permission classes** check the role and, where implemented, object
   permissions.
4. **Serializer** validates request data and represents response data.
5. **Selector** builds a read queryset in the caller's data scope.
6. **Service** performs a workflow, transaction, state transition, and
   relevant notifications/audit writes.
7. **Model/database** constraints provide durable integrity for supported
   uniqueness and range rules.

The view is an HTTP adapter. Complex workflows belong in service functions or
service classes, not views, serializers, signals, or model `save()` methods.

## Backend application boundaries

| Django app | Domain responsibility |
| --- | --- |
| `accounts` | Custom users, profiles, team membership/invitations, property-manager assignments, JWT/profile endpoints. |
| `properties` | Property portfolios, Units, images, property/unit selectors and services. |
| `listings` | Listing lifecycle, images, public marketplace access, expiry, and relisting. |
| `applications` | Applicant verification, applications, screening records and transitions. |
| `leases` | Tenant profiles, Lease lifecycle/history, and renewal alerts. |
| `finance` | Deposits, rent schedules/charges, payments/allocations, receipts, and invoice records. |
| `maintenance` | Tickets, assignments, activity history, and attachments. |
| `notifications` | Per-user notification listing and read actions. |
| `audit` | Selected audit actions and read-only audit API. |
| `reports` | Query-time dashboard, occupancy, finance, lease, and maintenance aggregates. |

Screening workflows currently live in the `applications` Django app. The
`backend/apps/screenings/` directory is a placeholder and is not installed as
a separate Django app. Active shared backend primitives are in
`backend/common/`; `backend/shared/` contains package scaffolding.

## Frontend architecture

The React application is a client-rendered SPA. `src/App.tsx` composes the
providers/routes; `src/app/` owns auth context and route guards;
`src/layouts/` owns the authenticated shell. Domain pages and hooks are
grouped under `src/features/<feature>/`. Shared presentation primitives live
under `src/components/`, and the common Axios/token utilities are under
`src/services/`.

TanStack Query manages API server state. Feature hooks wrap API calls and
invalidate dependent queries after successful mutations. React Hook Form
and Zod provide typed form state and client validation. Backend validation
and authorization remain authoritative.

## Cross-cutting concerns

- **Authentication:** custom email-based user and SimpleJWT access/refresh
  tokens.
- **Authorization:** business role plus record/property scope. Accountant
  finance scope comes from active Owner team membership.
- **Transactions:** multi-record domain operations use database transactions
  and locking where required.
- **Time:** `USE_TZ=True`; timestamp instants are UTC and the application
  timezone defaults to `Africa/Mogadishu`.
- **API pagination:** DRF default pagination uses page size 20.
- **Background jobs:** a management command exists for listing expiration;
  renewal-alert service has no shipped scheduler command.
- **API schema:** `drf-spectacular` is configured, but schema/Swagger routes
  are not registered.

## Operational dependencies and gaps

- PostgreSQL, secure environment variables, and a production email service
  are required for deployment.
- The production web server must serve the SPA fallback for client-side
  routes and route `/api/v1/` and `/admin/` to Gunicorn.
- Uploaded media requires an explicit durable storage and access policy.
- Configure and monitor the listing-expiry job; decide how to schedule
  renewal-alert generation.
- Audit reads are currently role-gated but are not filtered by portfolio.
  See [Security](14-security.md).

Related references: [Database Design](04-database-design.md),
[Permissions Matrix](03-permissions-matrix.md), and
[Deployment Guide](13-deployment-guide.md).
