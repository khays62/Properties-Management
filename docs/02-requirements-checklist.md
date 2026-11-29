# 02 - Requirements Checklist

## Contents

- [Platform and foundation](#platform-and-foundation)
- [Implemented product areas](#implemented-product-areas)
- [Frontend engineering](#frontend-engineering)
- [Explicitly limited or operationally pending](#explicitly-limited-or-operationally-pending)

This checklist records the current repository scope. “Implemented” means that
the corresponding application code exists; it is not a warranty that all
deployment, operational, or future product work is complete.

## Platform and foundation

- [x] React, TypeScript, and Vite frontend.
- [x] Django and Django REST Framework API under `/api/v1/`.
- [x] PostgreSQL database configuration; SQLite is not a supported runtime.
- [x] Custom email-based Django user and JWT access/refresh authentication.
- [x] UUID-based shared model primary keys, decimal currency values, timezone-
  aware timestamps, migrations, constraints, and indexes.
- [x] Role-based route/navigation and API permission boundaries.
- [x] Nginx/Gunicorn/Linux VPS identified as production target.
- [ ] Production Nginx, systemd, TLS, firewall, backup, and deployment
  configuration committed to this repository.

## Implemented product areas

- [x] Properties, units, manager assignment, archive, and unit numbering.
- [x] Listings, images, publish/pause/close, public marketplace, expiry, and
  re-listing.
- [x] Public applications with server-side email verification, application
  review, screening, withdrawal, approval/rejection, and notifications.
- [x] Tenant profile/account provisioning and password setup email.
- [x] Lease status workflow, history, activation, renewal, termination, and
  expiry.
- [x] Renewal-alert records and user actions.
- [x] Maintenance requests, assignment, lifecycle, activity, and attachments.
- [x] Security-deposit collection records, payments, refunds, and forfeiture.
- [x] Monthly rent schedules and idempotent monthly charge generation.
- [x] Payments, allocation across rent charges, receipts, reversals, and
  invoice issuance for a rent charge.
- [x] User notifications and append-only audit records for selected events.
- [x] Role-scoped dashboards and occupancy, finance, lease, and maintenance
  reports.
- [x] Unit and listing property-team access rules and finance scope for
  Accountants invited by an Owner.

## Frontend engineering

- [x] Feature-based React modules with typed API clients and feature hooks.
- [x] Shared component and design-token system.
- [x] TanStack Query for server state, Axios for HTTP, React Hook Form and Zod
  for forms.
- [x] Vitest component/API tests and Playwright end-to-end test setup.
- [x] Responsive app shell and role-aware navigation.

## Explicitly limited or operationally pending

- Rent schedules support **monthly** frequency only. A schedule does not
  automatically create charges; a user or operational job must invoke charge
  generation for a billing month.
- There is no prorated first-month rent calculation or automatic late-fee
  engine. Charge generation uses the lease dates and monthly due day.
- Deposits are tracked separately from rent. Refund/forfeiture exists, but an
  itemized damage deduction workflow or automatic application of a deposit to
  unpaid rent is not implemented.
- Renewal creates a successor lease requiring its own approval/activation.
  Deposit carry-forward is not automatic.
- `expire_listings` is provided as a management command and requires an
  operating-system scheduler in production. Renewal-alert generation has a
  service but no scheduled management command is currently included.
- Invoice issuance creates a record for a charge, but invoice list/detail API
  endpoints are not registered.
- Receipts support browser printing/Save as PDF and Excel-compatible CSV
  export; a server-side binary PDF/XLSX generation service is not included.
- `drf-spectacular` is installed and configured, but schema/Swagger routes are
  not registered in the root URL configuration.
- No third-party deployment manifests or ready-to-apply Nginx/Gunicorn
  configuration are present. Deployment still needs environment-specific VPS
  setup.

See [workflows](05-workflows.md), [API contract](06-api-contract.md), and
[development blueprint](09-development-blueprint.md) for details.
