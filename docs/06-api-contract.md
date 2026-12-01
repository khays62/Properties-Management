# 06 - API Contract

## Contents

- [Conventions](#conventions)
- [Authentication and profile](#authentication-and-profile)
- [Team](#team)
- [Properties, units, and listings](#properties-units-and-listings)
- [Applications and screenings](#applications-and-screenings)
- [Tenants, leases, and renewal alerts](#tenants-leases-and-renewal-alerts)
- [Finance](#finance)
- [Maintenance](#maintenance)
- [Notifications and audit](#notifications-and-audit)
- [Reports and health](#reports-and-health)

## Conventions

- Base path: `/api/v1/`; resource endpoints use trailing slashes.
- Authentication: JWT bearer access token in `Authorization: Bearer <token>`.
- Standard DRF pagination is enabled (default page size 20); list responses
  use the paginated envelope.
- Filter/query parameters are listed where implemented. Endpoint-level
  authentication and object scope still apply when a filter is provided.
- UUIDs are internal identifiers; user-facing UI should display names,
  reference numbers, or labels instead.
- API errors use DRF validation/permission responses. Clients should handle
  `401` authentication failures and `403` role/scope denials distinctly.

`drf-spectacular` is configured in Django settings, but no schema or Swagger
URL is currently registered in `config.urls`.

## Authentication and profile

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/auth/login/` | Obtain JWT access and refresh tokens. |
| `POST` | `/auth/token/refresh/` | Refresh access token. |
| `GET` | `/auth/me/` | Current authenticated user and role. |
| `GET`, `PATCH` | `/auth/profile/` | Read/update current profile. |
| `POST` | `/auth/tenant-password-setup/` | Set a Tenant password using the emailed token. |

## Team

- `/team/` — Owner-managed team members; actions include `deactivate` and
  `reactivate`.
- `/team/invitations/` — Owner-managed invitations; detail actions include
  `resend` and `revoke`; `POST /team/invitations/accept/` accepts an invitation
  using its invitation ID, token, and new password.
- `GET /properties/manager-options/` — active Property Managers in the
  authenticated Owner's team.
- `POST /properties/{id}/assign-manager/` — assign a team Manager to the
  specified property.

## Properties, units, and listings

| Resource | Base path | Extra actions |
| --- | --- | --- |
| Properties | `/properties/` | `/{id}/archive/`, manager options/assignment |
| Units | `/units/` | `/next-number/`, `/availability/` |
| Unit images | `/unit-images/` | Standard image resource actions |
| Listings | `/listings/` | `/{id}/publish/`, `pause/`, `close/`, `expire/`, `relist/`; collection `/public/` |
| Listing images | `/listing-images/` | Standard image resource actions |
| Public listing detail | `/listings/public/{listing_id}/` | Anonymous, public fields only |

Public listing search accepts `search`, `city`, and `available_date`.
Expired listings are excluded from public reads and application submission
even if the periodic expiry command has not yet run.

## Applications and screenings

- `POST /applications/email-verification/send/` sends an applicant code.
  Requests are limited to 30 per client IP per hour, with a 60-second resend
  cooldown for each email address.
- `POST /applications/email-verification/verify/` verifies the code and
  returns a short-lived verification token. Requests are limited to 10 per
  client IP per hour, and each code allows at most five incorrect attempts.
- `POST /applications/` is public but requires valid email verification for
  the same applicant email.
- `/applications/` and `/applicants/` management reads/actions require an
  Owner or assigned Property Manager with access to the listing's property.
- Application actions: `/{id}/review/`, `start-screening/`, `approve/`,
  `reject/`, and `withdraw/`.
- `/screenings/` actions: `/{id}/start/`, `pass/`, and `fail/`.

Screening and application list filters include status, property/listing,
reviewer, submission date, and search fields as applicable. Anonymous users
cannot retrieve applicant or screening records.

## Tenants, leases, and renewal alerts

- `/tenants/` — Owner/Manager tenant records; filters include status and
  search.
- `/leases/` — Owner/Manager lease management; Tenants may read their own
  leases. Finance-specific lease selection uses `/lease-options/`.
- Lease actions: `/{id}/submit-for-approval/`, `approve/`, `activate/`,
  `renew/`, `terminate/`, and `expire/`.
- `/renewal-alerts/` — alerts scoped to the Tenant or property team.
  Actions: `/{id}/mark-read/` and `resolve/`.

Lease list filters include status, Tenant, property, Unit, date range, and
search. Renewal actions are workflow transitions, not direct status edits.

## Finance

| Resource | Base path | Actions |
| --- | --- | --- |
| Finance lease options | `/lease-options/` | Read options for finance forms within caller's scope |
| Deposits | `/deposits/` | `/{id}/record-payment/`, `refund/`, `forfeit/` |
| Rent schedules | `/rent-schedules/` | Create/list/update monthly schedule records |
| Rent charges | `/rent-charges/` | `/generate/`, `/{id}/mark-overdue/`, `issue-invoice/` |
| Payments | `/payments/` | `/record-and-allocate/`, `/{id}/allocate/`, `reverse/` |
| Receipts | `/receipts/` | Read-only list/detail |

Finance write actions are available to Owners, assigned Property Managers,
and Accountants within the scope defined in
[03 - Permissions Matrix](03-permissions-matrix.md). Tenants can read their
own related finance records but cannot mutate them.

Important inputs include billing month/year for charge generation, amount and
reference for payment/deposit transactions, and allocation rows referencing
rent charges. Payment allocations must equal the transaction amount and are
validated against Tenant/charge scope and outstanding balances.

Invoice issuance is available per rent charge. Invoice list/detail endpoints
are not registered. Receipt print/CSV features are client-side presentations
of receipt/payment/allocation data, not separate file-generation endpoints.

## Maintenance

- `/maintenance-tickets/` — ticket list/create/detail.
- Ticket actions: `/{id}/manager-options/`, `assign/`, `start/`, `resolve/`,
  `close/`, and `cancel/`.
- `/maintenance-attachments/` — upload validated multipart attachments.
- `/maintenance-activities/` — read-only ticket activity history.

Owners and assigned Managers are property-scoped; Tenants are restricted to
their own tickets. Attachments accept JPG, JPEG, PNG, and PDF within the
configured size limit.

## Notifications and audit

- `/notifications/` — current user's notifications only; actions
  `/{id}/mark-read/` and collection `/mark-all-read/`.
- `/audit-logs/` — read-only selected workflow audit events, role-gated to
  Owners, Property Managers, and Accountants. The current selector supports
  filters but does not restrict results to a caller's property/team scope;
  review this cross-portfolio visibility before production use.

## Reports and health

- `GET /reports/dashboard/` — role-specific dashboard, including a Tenant's
  own summary.
- `GET /reports/occupancy/`
- `GET /reports/financial-summary/`
- `GET /reports/leases/`
- `GET /reports/maintenance/`
- `GET /health/` — API health response.

Report filters include property, city, dates, and status where relevant.
Lease reports additionally support an expiring horizon (`days`). Occupancy is
a current snapshot rather than a historical snapshot.
