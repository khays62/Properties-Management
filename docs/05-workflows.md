# 05 - Workflows

## Contents

- [Team and portfolio setup](#1-team-and-portfolio-setup)
- [Unit, listing, and public marketplace](#2-unit-listing-and-public-marketplace)
- [Application, verification, and screening](#3-application-verification-and-screening)
- [Lease and tenant lifecycle](#4-lease-and-tenant-lifecycle)
- [Renewal alerts](#5-renewal-alerts)
- [Maintenance](#6-maintenance)
- [Finance](#7-finance)
- [Notifications, audit, and reports](#8-notifications-audit-and-reports)

This document describes current service behavior and identifies automation
that still needs operations support. Services are the source of truth for
multi-record workflows; API views validate/dispatch requests and frontend
forms guide user input.

## 1. Team and portfolio setup

1. An Owner creates a Property and Units.
2. The Owner invites Property Managers or Accountants. Accepting an invite
   creates/activates a team membership.
3. The Owner assigns a Property Manager to specific properties. An active team
   membership by itself does not grant the manager property access.
4. Accountants access finance/report data only for properties belonging to
   Owners with an active membership for that Accountant.

## 2. Unit, listing, and public marketplace

1. A Unit belongs to a Property and has its own rent, deposit, and availability
   state. Unit numbering is generated within that Property.
2. An Owner or assigned Property Manager creates a Listing for an eligible
   Unit. Rent and deposit values describe the offer and are copied from the
   Unit by the UI.
3. Publishing makes the Listing publicly searchable while its Property is
   active. `available_date` is the earliest move-in date; `expires_at` is the
   deadline for the public offer.
4. At/after expiry, public list/detail endpoints hide the Listing and reject
   new applications immediately. The `expire_listings` command marks an
   eligible listing `EXPIRED` and returns a still-`LISTED` unit to
   `AVAILABLE`.
5. An application submitted before expiry can keep the listing internally
   available while it is under review/screening/approved. The unit is not
   released while that application can proceed to a lease.
6. A closed/expired listing remains history. **Re-list this unit** creates or
   reopens a draft for the same available Unit; it does not create another
   Unit. The Owner/Manager reviews and publishes the new listing.

Listing status: `DRAFT → PUBLISHED ↔ PAUSED`, then `CLOSED` or `EXPIRED` as
appropriate. Unit state is a separate lifecycle: for example `AVAILABLE →
LISTED → OCCUPIED`, and the Unit returns to `AVAILABLE` after eligible lease
termination/expiry.

## 3. Application, verification, and screening

1. The anonymous applicant selects a public listing and enters their contact,
   employment, income, address, move-in date, and optional notes.
2. The applicant requests a one-time email verification code, then submits
   the code. Codes are throttled, expire, and are not stored in plaintext.
   Successful verification returns a short-lived verification token.
3. The application submit request must include valid verification for the
   same normalized email. Verification is consumed as part of application
   creation so it cannot be reused.
4. The service creates the Applicant and RentalApplication together and
   notifies the property Owner and active assigned Property Manager(s).
   Duplicate active applications for the same listing/email are rejected.
5. An Owner or assigned Manager moves `SUBMITTED → UNDER_REVIEW`, then starts
   screening. Screening checks can record income, employment, references,
   score, and notes.
6. A screening result is `PASSED`, `FAILED`, or `NEEDS_REVIEW`. Approval
   requires a passed screening. An application can be rejected with a reason,
   or the applicant can withdraw while the application is still eligible.
7. Applicants cannot read internal screening/review records through
   management endpoints.

Application statuses include `SUBMITTED`, `UNDER_REVIEW`, `SCREENING`,
`APPROVED`, `REJECTED`, and `WITHDRAWN`. Screening statuses include
`PENDING`, `IN_PROGRESS`, `PASSED`, `FAILED`, and `NEEDS_REVIEW`.

## 4. Lease and tenant lifecycle

1. An Owner or assigned Manager creates a draft Lease from an approved
   application after screening passes. If no Tenant account/profile exists
   for the applicant, the service provisions one and sends a time-limited
   password-setup email.
2. The Lease has a term, monthly rent, security-deposit amount, and monthly
   due day (1–31). The due day identifies the day rent is due each month;
   months shorter than that day use their final calendar day.
3. Lease transitions include `DRAFT → PENDING_APPROVAL → APPROVED → ACTIVE`.
   Activation marks the Unit `OCCUPIED` and closes the public Listing.
4. A renewal marks the old Lease `RENEWED` and creates a successor Lease
   beginning the day after the old end date. The new Lease requires its own
   approval and activation. Renewal does not republish the old Listing, and
   deposit carry-forward is not automatic.
5. Termination/expiry ends the Lease and releases the Unit when no other
   blocking lease remains. The old Listing stays closed; create/relist a
   separate listing if the Unit should be advertised again.
6. Status history records lease transitions. Overlapping lease terms for the
   same Unit are rejected.

## 5. Renewal alerts

The renewal service can generate idempotent alerts 90, 60, and 30 days before
lease end. An active Lease entering its 90-day window can move to `EXPIRING`.
Tenants can read their own alerts; Owners/Managers can manage alerts for their
scope. The service exists, but a scheduled management command/production
scheduler integration for renewal-alert generation is not included.

## 6. Maintenance

1. A Tenant creates a ticket for a Unit in an active Lease. An Owner or
   assigned Manager may also create tickets for tenants in eligible leases.
2. A new ticket starts `OPEN`. Stakeholders receive notifications based on
   the property and ticket participants.
3. An Owner/Manager assigns the ticket to an eligible Property Manager for
   that property. Assignment changes status to `ASSIGNED`; the assignment
   notes are optional instructions/context.
4. Work proceeds through `IN_PROGRESS`, `RESOLVED`, and `CLOSED`. Resolution
   requires resolution notes. An eligible open ticket may be cancelled.
5. Activity rows record ticket creation and workflow actions. Attachments are
   validated by type and size.

## 7. Finance

### Rent charges

1. After a Lease is active, create its monthly `RentSchedule`. The due day
   must match the Lease payment due day.
2. A schedule is configuration only; it does not automatically create a
   charge. Generate charges for a selected month/year.
3. A charge is created only when the Lease covers that month's due date.
   Charges are unique per Lease/month/year; rerunning generation identifies
   existing charges and leaves them unchanged.
4. A charge starts `PENDING` if not yet due or `OVERDUE` if generated after
   the due date. There is no automatic late-fee calculation. Partial payment
   reduces its balance and changes its status; a fully settled charge becomes
   `PAID`.

### Deposit and payments

1. Creating a Deposit record tracks the Lease's security-deposit obligation;
   it does not mean money has been received. Record deposit payment separately.
   A zero required amount is `NOT_REQUIRED`.
2. Deposit refunds and forfeiture are handled separately from rent charges.
3. A rent Payment records actual money received. A completed Payment means
   that transaction was recorded and allocated; it does not mean every
   associated rent charge is fully paid.
4. Payment allocations can cover one or more eligible charges for that
   Tenant. The total allocation must equal the payment amount and cannot
   exceed a charge's remaining balance.
5. Successful allocation updates charge balances/statuses and creates a
   Receipt. The receipt is linked one-to-one to the Payment.
6. Reversing a payment retains its history, marks it `REVERSED`, and restores
   the allocated charge balances. A charge/invoice/payment should not be
   erased as if the financial event never happened.
7. Issuing an invoice creates/returns one Invoice for a rent charge; it is not
   a payment or receipt.

The normal flow is **Lease → Deposit/Rent Schedule → Generate monthly charge
→ Record and allocate payment → Receipt**. The first charge may require an
explicit business decision where the Lease starts after its monthly due day:
there is currently no prorated first-month calculation.

## 8. Notifications, audit, and reports

- Notifications belong to a single user and are marked read individually or
  in bulk. They are created by relevant application, lease, maintenance,
  payment, and renewal workflows.
- Audit logs capture selected sensitive actions and are append-only through
  the application interface.
- Reports aggregate source records at query time; they are not stored
  snapshots. Owners and Managers see their property scope, Accountants see
  their active-owner membership scope, and Tenants see their own dashboard.
