# Database Design

This document describes the Django models and database constraints currently
present in the repository. It is an implementation reference, not a proposed
future schema.

## Contents

- [Database conventions](#database-conventions)
- [Entity relationship diagram](#entity-relationship-diagram)
- [Entities by domain](#entities-by-domain)
- [Integrity rules](#integrity-rules)
- [Financial data](#financial-data)
- [Dates and timestamps](#dates-and-timestamps)
- [Migrations and schema changes](#migrations-and-schema-changes)

## Database conventions

- PostgreSQL is the only supported database.
- Domain models inherit from `common.models.BaseModel` or `UUIDModel`.
  `BaseModel` provides a UUID primary key plus `created_at` and `updated_at`;
  history/activity rows that need only creation time use `UUIDModel` with an
  explicit timestamp.
- Currency values use `DecimalField`; no monetary amount is stored as a
  binary floating-point value.
- Django runs with `USE_TZ=True`. Timestamp instants are timezone-aware and
  PostgreSQL stores them normalized to UTC. The configured application
  timezone defaults to `Africa/Mogadishu`.
- Foreign keys specify deletion behavior and `related_name`. The database
  schema is versioned by committed Django migrations.
- Constraints and indexes are defined for important uniqueness, ranges,
  workflow state lookups, and common access patterns. Not every cross-record
  business rule is expressible as a database constraint; services and model
  validation enforce the remaining rules.

## Entity relationship diagram

```mermaid
erDiagram
    USER ||--o| USER_PROFILE : has
    USER ||--o{ TEAM_MEMBERSHIP : member
    USER ||--o{ TEAM_MEMBERSHIP : owner
    USER ||--o{ TEAM_INVITATION : invited_user
    USER ||--o{ TEAM_INVITATION : invited_by
    USER ||--o{ PROPERTY : owns
    PROPERTY ||--o{ UNIT : contains
    UNIT ||--o{ UNIT_IMAGE : has
    UNIT ||--o{ LISTING : advertised_as
    LISTING ||--o{ LISTING_IMAGE : has
    LISTING ||--o{ RENTAL_APPLICATION : receives
    APPLICANT ||--o{ RENTAL_APPLICATION : submits
    RENTAL_APPLICATION ||--o| SCREENING : screened_by
    USER ||--o| TENANT : account
    TENANT ||--o{ LEASE : holds
    UNIT ||--o{ LEASE : leased_under
    RENTAL_APPLICATION ||--o{ LEASE : originates
    LEASE ||--o{ LEASE_STATUS_HISTORY : records
    LEASE ||--o{ RENEWAL_ALERT : generates
    LEASE ||--o| DEPOSIT : secures
    LEASE ||--o| RENT_SCHEDULE : schedules
    LEASE ||--o{ RENT_CHARGE : billed_by
    RENT_CHARGE ||--o| INVOICE : invoiced_as
    TENANT ||--o{ PAYMENT : makes
    PAYMENT ||--o{ PAYMENT_ALLOCATION : allocates
    RENT_CHARGE ||--o{ PAYMENT_ALLOCATION : receives
    PAYMENT ||--o| RECEIPT : acknowledged_by
    TENANT ||--o{ MAINTENANCE_TICKET : requests
    UNIT ||--o{ MAINTENANCE_TICKET : concerns
    MAINTENANCE_TICKET ||--o{ MAINTENANCE_ACTIVITY : records
    MAINTENANCE_TICKET ||--o{ MAINTENANCE_ATTACHMENT : includes
    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ AUDIT_LOG : performs
```

The diagram omits reverse relations, nullable references, and some actors for
readability. In particular:

- `PropertyAssignment.property_id` is a UUID field, not a Django foreign key
  to `Property`. Its manager is a foreign key to `User`.
- `ApplicantEmailVerification` is keyed by email and stores hashed code and
  verification-token material; it has no foreign key to `Applicant`.
- `Screening` is one-to-one with `RentalApplication`. A `Lease` references its
  source application, Tenant, and Unit.

## Entities by domain

| Domain | Models | Core relationships and purpose |
| --- | --- | --- |
| Accounts | `User`, `UserProfile`, `TeamMembership`, `TeamInvitation`, `PropertyAssignment` | Email-based user and business role; profile; Owner-to-staff membership and invitations; manager-to-property assignment. |
| Properties | `Property`, `Unit`, `UnitImage` | Owner portfolio, rentable units, and unit media. |
| Listings | `Listing`, `ListingImage` | A dated public offer for a Unit and its media. A Unit can have listing history. |
| Applications | `Applicant`, `ApplicantEmailVerification`, `RentalApplication`, `Screening` | Applicant contact/employment data, email verification state, submitted request, and one screening record. |
| Leases | `Tenant`, `Lease`, `LeaseStatusHistory`, `RenewalAlert` | Tenant account/profile, lease term, recorded status transitions, and renewal reminders. |
| Finance | `Deposit`, `RentSchedule`, `RentCharge`, `Payment`, `PaymentAllocation`, `Receipt`, `Invoice` | Separate security deposit and recurring rent-charge/payment lifecycles. |
| Maintenance | `MaintenanceTicket`, `MaintenanceActivity`, `MaintenanceAttachment` | Tenant/unit repair request, action history, and validated uploads. |
| Notifications | `Notification` | Read state and message addressed to one user. |
| Audit | `AuditLog` | Selected append-only operational audit events. |
| Reports | No report-specific model | Read-time aggregation of existing domain records. |

## Integrity rules

### Accounts and ownership

- `User.email` is unique; the email is the login identifier.
- `TeamMembership` is unique for each Owner/user pair. Team members must have
  the Property Manager or Accountant role.
- `Property.code` is unique across the database (not merely within one
  Owner's portfolio).
- A Property's owner must have the Owner role.
- `PropertyAssignment` validates that its manager has the Property Manager
  role. The property UUID is indexed with active state, but it is not backed
  by a database foreign-key constraint.

### Units and listings

- `(property, unit_number)` is unique; unit number generation is scoped to a
  Property.
- Unit bedroom/bathroom/deposit values cannot be negative, and rent must be
  greater than zero.
- Only one active Listing per Unit is allowed while its status is `PUBLISHED`
  or `PAUSED`. Historical closed/expired listings remain associated with the
  Unit.
- Listing rent must be positive and its deposit amount nonnegative.
- Unit and listing images accept JPG, JPEG, PNG, or WebP and have a 5 MB size
  limit.

### Applications, screening, and leases

- A RentalApplication is unique per listing/applicant while the application
  has an active status (`SUBMITTED`, `UNDER_REVIEW`, or `SCREENING`).
- A rejected application must have a rejection reason.
- Each application has at most one Screening; scores are in the range 0–100
  when present.
- A Tenant is one-to-one with its User. A Lease references a Tenant, Unit,
  and source RentalApplication.
- Lease rent is greater than zero; deposit amount is nonnegative; due day is
  1–31; start date must be before end date.
- Lease overlap prevention for a Unit is checked by model/service validation
  while the service locks the relevant Unit. It is not represented by a
  PostgreSQL exclusion constraint.
- Renewal alerts allow only 90-, 60-, or 30-day offsets and are unique per
  Lease/offset pair.

### Finance

- A Lease has at most one Deposit and one RentSchedule.
- `Deposit.required_amount` must match the Lease's security-deposit amount;
  `paid_amount` cannot exceed the required amount. A zero obligation is
  `NOT_REQUIRED`.
- Rent schedules are constrained to monthly frequency and one per Lease.
  Their due day must match the Lease payment due day.
- `(lease, billing_month, billing_year)` is unique for RentCharge.
  `amount > 0`, and `0 <= balance <= amount`.
- Payment references are unique and payment amount must be positive.
- A PaymentAllocation pair `(payment, rent_charge)` is unique; allocated
  amount must be positive and cannot exceed the payment total or current
  charge balance. Tenant matching and allocation-total equality are also
  enforced in the workflow service.
- Receipt has a one-to-one protected relation with Payment. Invoice has a
  one-to-one protected relation with RentCharge.

### Maintenance and history

- Maintenance tickets reference a Tenant and Unit; assigned users must have
  the Property Manager role.
- Ticket category, priority, and status values are checked against declared
  choices.
- Maintenance activity and attachments reference their ticket and are
  timestamped.
- The AuditLog API is read-only and its application manager protects against
  updates/deletes. Its current query selector does **not** scope logs by
  property or team membership; see [Security](14-security.md).

## Financial data

The security-deposit amount is entered on Unit/Listing/Lease at different
workflow stages. Finance `Deposit` records the required and collected amount,
payment reference/date/method, and status. It is not advance rent.

Monthly rent is represented separately:

1. `RentSchedule` stores the recurring monthly due day for a Lease.
2. `RentCharge` stores one month's obligation, due date, original amount, and
   remaining balance.
3. `Payment` stores actual received money.
4. `PaymentAllocation` applies a Payment to one or more eligible RentCharges.
5. A successfully allocated Payment has a `Receipt`.
6. `Invoice` is a separate one-per-charge record and does not indicate
   payment.

Refund/forfeiture states exist for Deposit. Itemized deductions and automatic
deposit-to-rent allocation are not modeled.

## Dates and timestamps

Timestamp fields (such as `created_at`, `updated_at`, `published_at`, and
`generated_at`) represent instants and are timezone-aware under `USE_TZ=True`.
Date fields (such as `start_date`, `end_date`, `due_date`, `payment_date`, and
`alert_date`) represent calendar dates and must not be shifted by timezone
conversion. The application timezone defaults to `Africa/Mogadishu`; store
and exchange timestamp instants in UTC.

## Migrations and schema changes

Migrations live in each installed Django app's `migrations/` directory.
After a model change:

1. Review the model and its validators/constraints.
2. Create and inspect the migration with `python manage.py makemigrations`.
3. Apply locally with `python manage.py migrate`.
4. Run `python manage.py makemigrations --check --dry-run` and relevant tests.
5. Commit the migration with the model change.

For local setup and commands, see
[Installation and Environment](11-installation-and-environment.md) and
[Contributing](15-contributing.md).
