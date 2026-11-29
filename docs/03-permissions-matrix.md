# 03 - Permissions Matrix

## Contents

- [Role and data scope](#role-and-data-scope)
- [Scope rules](#scope-rules)
- [Team and system administration](#team-and-system-administration)
- [Security expectations](#security-expectations)

Permissions are enforced by the API, not only by frontend navigation.
Role checks are combined with object/queryset scope. A hidden menu item is not
a substitute for server-side authorization.

## Role and data scope

| Resource/action | Owner | Property Manager | Tenant | Accountant |
| --- | --- | --- | --- | --- |
| Properties | Create/manage owned properties | Read/manage assigned properties, subject to action permission | No portfolio access | No property administration |
| Units and listings | Manage owned properties | Manage assigned properties | Public marketplace only | No property/listing administration |
| Team invitations/membership | Invite/manage their own team | No | No | No |
| Applications and screenings | Manage applications for owned properties | Manage applications for actively assigned properties | Public application submission only; no review access | No application review |
| Tenants and leases | Manage owned properties | Manage assigned properties | Read own lease records; no lease administration | Finance-specific lease options only |
| Renewal alerts | Manage alerts for owned properties | Manage alerts for assigned properties | Read own alerts | No lease administration |
| Maintenance | Manage tickets on owned properties | Manage tickets on assigned properties | Create and read own tickets; limited own-ticket actions | No maintenance management |
| Deposits, rent schedules, charges | Manage for owned properties | Manage for assigned properties | Read own related records; no finance writes | Finance actions for properties of active inviting Owner(s) |
| Payments and receipts | Manage for owned properties | Manage for assigned properties | Read own payment/receipt records | Finance actions for properties of active inviting Owner(s) |
| Reports/dashboard | Owned-property reports | Assigned-property reports | Own dashboard only | Finance/reporting scope for active inviting Owner(s) |
| Notifications | Own notifications | Own notifications | Own notifications | Own notifications |
| Audit logs | Read (role-gated) | Read (role-gated) | No | Read (role-gated) |

Exact allowed actions depend on each endpoint's permission class and workflow
state. For example, a Tenant can read their own finance records but cannot
create a payment or change a charge.

## Scope rules

- **Owner:** the owner relationship on the property is the portfolio boundary.
- **Property Manager:** records must belong to a property with an active
  assignment to that manager. Assignment validation is also checked by the
  service for sensitive operations.
- **Tenant:** access is resolved from the authenticated user's Tenant profile
  and limited to that Tenant's related records.
- **Accountant:** finance/reporting access is limited to properties owned by
  users who have an active `TeamMembership` with that Accountant. An inactive
  membership or unrelated Owner does not grant access. If a Tenant has leases
  across multiple property owners, the accessible finance tenant set excludes
  tenants whose leases cross outside the Accountant's accessible portfolio.
- **Notifications:** every role can only access notifications addressed to
  the current user.
- **Audit logs:** the endpoint currently checks only the Owner/Manager/
  Accountant roles. Its selector does not apply property or team-membership
  filtering, so audit data is not portfolio-scoped in the current
  implementation.

## Team and system administration

Only Owners manage their staff invitations and team membership. Owners may
invite Property Managers and Accountants. Property Managers additionally need
an active property assignment to work on a particular property.

Django superusers are system administrators, not a fifth business role.
`has_role` checks the four declared business roles; do not assume that
`is_superuser` alone grants a business API role. Use the Django admin and
platform administration process for system-level tasks.

## Security expectations

- Filter list querysets to the caller's scope before serialization.
- Apply object-level checks to retrieve and mutating actions.
- Validate the related property/lease/tenant again in workflow services.
- Return `401` for missing/invalid authentication and `403` for authenticated
  callers lacking role or scope permission.
- Do not expose private applicant screening data on public endpoints.
- Do not use client-provided UUIDs as proof of authorization.
- Before production use, review and add object/portfolio filtering to audit
  logs if users must not see events outside their portfolio.

Endpoint families and workflow-specific actions are documented in
[06 - API Contract](06-api-contract.md).
