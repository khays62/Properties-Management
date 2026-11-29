# 07 - Frontend Architecture

## Contents

- [Application entry and route layers](#application-entry-and-route-layers)
- [Feature-based modules](#feature-based-modules)
- [Shared layers](#shared-layers)
- [Server state and forms](#server-state-and-forms)
- [Role-aware experience](#role-aware-experience)
- [Public routes and tenant onboarding](#public-routes-and-tenant-onboarding)
- [Testing](#testing)

## Application entry and route layers

`src/main.tsx` mounts the React application; `src/App.tsx` wires providers and
the route tree. `src/app/` contains authentication state and route guards.
Guest, authenticated, and role-aware route components protect internal
screens. `src/layouts/` contains the shared shell, sidebar, and navigation.
The public marketplace is available without a business account.

The frontend is client-rendered. On a production web server, direct navigation
to a client-side route must return the SPA entry document (Nginx `try_files`
fallback); server-side rendering is not configured.

## Feature-based modules

`src/features/<feature>/` groups feature-specific pieces together:

- `api/` — HTTP calls and response validation/mapping.
- `hooks/` — TanStack Query queries/mutations and cache invalidation.
- `pages/` — route-level screens.
- `components/` — feature forms, dialogs, tables, actions, and detail panels.
- `types/` — TypeScript types and Zod schemas.
- `tests/` or colocated test files — feature and API tests.

Current feature areas include:

| Feature | Responsibility |
| --- | --- |
| `auth`, `profile`, `team` | Login, session/profile, invitations and team management |
| `properties`, `units`, `listings`, `marketplace` | Portfolio setup, public inventory, listing lifecycle, applications entry |
| `applications`, `screenings` | Review, screening, approval/rejection workflows |
| `leases`, `renewals` | Lease actions, successor leases, renewal alerts |
| `finance`, `rent`, `deposits`, `payments` | Rent schedules/charges, deposits, transactions and receipts |
| `maintenance`, `notifications` | Maintenance tickets and user inbox |
| `dashboard`, `reports` | Role-specific summaries and reporting |
| `workflows` | Shared/streamlined cross-feature workflow views |

Some similarly named feature folders are intentionally separate navigation
or workflow concerns; follow existing imports and route definitions before
adding another module.

## Shared layers

- `src/components/ui/` — foundational Button, Card, Input, Select, Textarea,
  Badge, and status components.
- `src/components/form/` — address/currency/date fields, entity selectors,
  notes, property, listing, and tenant selectors.
- `src/components/data/` — tables, page headers, filters, search, pagination,
  and breadcrumbs.
- `src/components/data-display/` — reusable data presentation components.
- `src/components/feedback/` — loading, error, empty-state, alert, and toast
  feedback.
- `src/components/overlays/` — modals, confirmation dialogs, and action
  dropdowns.
- `src/components/layout/` and `src/layouts/` — reusable layout primitives
  and the authenticated application shell.
- `src/services/` — shared Axios client and access/refresh token handling.
- `src/hooks/`, `src/constants/`, `src/types/`, and `src/utils/` — cross-
  feature helpers and shared definitions.
- `src/styles/` — design tokens, global styles, and component styles.

## Server state and forms

TanStack Query manages API server state. Queries use feature query keys;
mutations invalidate or update dependent queries so dashboards and lists
reflect successful workflow actions. Axios is configured with the
`VITE_API_BASE_URL`, bearer authentication, refresh-token handling, and
request timeout. Authentication interceptors coordinate concurrent refresh
requests and clear the session when refresh fails.

Forms use React Hook Form with Zod validation (including the resolver). Keep
client validation aligned with API expectations, but treat the backend
serializer, permission class, and workflow service as authoritative.

## Role-aware experience

Navigation and dashboard pages differ by Owner, Property Manager, Tenant, and
Accountant. The frontend hides unavailable actions and shows scoped options,
but backend querysets and permission classes remain the security boundary.
Do not treat a frontend role check or a UUID selector as authorization.

## Public routes and tenant onboarding

The public experience includes the landing page, searchable listings, listing
details, application form, application confirmation, and password setup.
Email verification occurs before public application submission. Internal
review and screening data are not exposed through these pages.

## Testing

Vitest covers components, API mapping, workflow UI, and form behavior.
Playwright tests live in `tests/e2e/` and run with one worker against the
configured base URL. See [09 - Development Blueprint](09-development-blueprint.md)
for commands and local API setup.
