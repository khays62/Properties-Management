# User Guide

This guide describes the main workflows available in the application. Exact
menu visibility depends on the signed-in role and the records assigned to that
user.

## Contents

- [Before you begin](#before-you-begin)
- [Owner workflow](#owner-workflow)
- [Property Manager workflow](#property-manager-workflow)
- [Applicant workflow](#applicant-workflow)
- [Tenant workflow](#tenant-workflow)
- [Accountant workflow](#accountant-workflow)
- [Finance sequence](#finance-sequence)
- [Status and business terms](#status-and-business-terms)

## Before you begin

The application has four business roles: Owner, Property Manager, Tenant, and
Accountant. A user's role and data scope come from the backend account and
team/property records. If a menu or record is unavailable, confirm the role,
active team membership, and property assignment before assuming the page is
broken.

An application approval is not itself an active tenancy. The Owner/Manager
still needs to complete the Lease workflow and activate the Lease.

## Owner workflow

1. **Set up the portfolio.** Create a Property and then add its Units. Unit
   numbers are generated per Property. Confirm the Unit's monthly rent and
   security-deposit amount before advertising it.
2. **Invite the team.** Invite a Property Manager or Accountant. The invitee
   must accept the invitation; assign a Property Manager to each Property
   they are expected to manage.
3. **Advertise a Unit.** Create a Listing for an eligible available Unit,
   review its public description, monthly rent, advertised deposit,
   availability date, and optional expiry, then publish it.
4. **Review applications.** Open a submitted application, move it into
   review, start screening, record checks/results, and approve only after
   screening passes. Rejections require a reason.
5. **Create and activate a Lease.** Create a Lease from the approved
   application, submit it for approval, approve it, and activate it when the
   agreement begins. Activation occupies the Unit and closes the old Listing.
6. **Set up finance.** Create the Lease's deposit record and record the
   deposit payment only when funds have actually been received. Create its
   monthly Rent Schedule, generate each monthly charge, and record/allocate
   payments as they arrive.
7. **Monitor operations.** Review maintenance tickets, renewal alerts,
   notifications, and dashboards/reports for the Owner's portfolio.
8. **Re-list after move-out.** A terminated/expired Lease does not reopen the
   old Listing. Use the Unit's relist workflow to create/reopen a draft,
   inspect it, and publish it again.

## Property Manager workflow

1. Accept the Owner's team invitation.
2. Confirm that the Owner has assigned the required Properties to you.
   Membership without a property assignment does not grant portfolio access.
3. Manage the assigned Properties' Units and Listings, review applications,
   coordinate screening, and perform allowed Lease/maintenance/finance
   actions.
4. For maintenance, assign a ticket only to an eligible manager for that
   Property, record progress, and add resolution notes before resolving.
5. Use notifications and property-scoped reports to track follow-up work.

The backend checks the assignment and property scope; changing a URL or
submitting another user's UUID does not grant access.

## Applicant workflow

1. Browse public listings and open the listing details.
2. Select **Apply** and enter applicant, contact, employment/income, address,
   and move-in details.
3. Request an email verification code, open the email, and verify the code
   for that email address.
4. Submit the application using the verified email. The verification must be
   current and cannot be reused.
5. Keep the application confirmation for reference. Review/screening data is
   private and is not exposed as a public applicant portal in the current
   API.

## Tenant workflow

1. When a Lease is created for a new applicant account, follow the
   time-limited password-setup link sent by email.
2. Sign in to view the Lease, personal dashboard, related charges/payments/
   receipts, notifications, and renewal alerts.
3. Create a maintenance ticket for a Unit covered by an active Lease. Include
   a clear description and attach an allowed photo/PDF where useful.
4. Track ticket status and activity. A Tenant may cancel an eligible open
   ticket; property managers handle assignment and work progression.
5. Pay against the charges shown by the property team using the supported
   offline payment process; the application records the payment and its
   allocations but does not itself move money between bank/mobile-money
   providers.

## Accountant workflow

1. Accept an Owner's Accountant invitation.
2. Open Finance to review or manage the finance records and reports available
   for that Owner's properties.
3. If multiple Owners have actively invited the same Accountant, the
   accessible portfolio is the union of those Owners' properties, subject to
   cross-owner Tenant isolation rules.
4. If an Owner deactivates the team membership, their properties should no
   longer be part of the Accountant's finance scope.

Accountants do not receive general property, application, tenant-management,
or lease-administration access. Finance forms use finance-scoped lease
options rather than the general lease-management endpoint.

## Finance sequence

Use the following sequence for recurring rent:

1. **Lease:** confirm the active Lease and its rent, deposit, and due day.
2. **Deposit:** create the security-deposit obligation. Record a deposit
   payment only after receiving the money. Deposit is separate from monthly
   rent.
3. **Rent Schedule:** create one monthly schedule for the Lease. It uses the
   Lease's due day; the schedule does not create charges by itself.
4. **Rent Charge:** generate a charge for the intended billing month/year.
   Generation is idempotent: existing charges are returned/reported as
   already generated and are not overwritten.
5. **Payment:** choose the Tenant's outstanding rent charges and record the
   amount actually received. A payment may be allocated to one or more
   eligible charges. The payment's `COMPLETED` state describes the transaction;
   each charge separately shows its paid/remaining balance.
6. **Receipt:** review, print/save as PDF, or export the receipt's detail as
   Excel-compatible CSV.

Refunds/forfeiture apply to deposits. Reverse applies to completed rent
payments and preserves the payment/receipt history while restoring charge
balances. Invoice issuance creates an invoice record for a charge; it is not
a payment or receipt.

## Status and business terms

| Term | Meaning in this application |
| --- | --- |
| `OVERDUE` | A rent charge has passed its due date and still has a balance. No automatic late fee is calculated. |
| `PARTIALLY_PAID` | Some money is allocated to a charge, but a balance remains. |
| Payment `COMPLETED` | The recorded payment transaction has completed allocation; it does not mean every rent charge is fully paid. |
| `Security deposit` | Contractual funds held as security, tracked separately from rent charges. |
| `Renewal` | A successor Lease is created; it must still be approved/activated. Deposit carry-forward is not automatic. |
| `Withdraw` | Applicant withdraws an eligible application; it is not a manager rejection and does not erase the record. |
| Listing `Expires at` | The deadline for public application availability. Expiry does not, by itself, make an occupied Unit available. |

For exact transitions and constraints, see
[Business Workflows](05-workflows.md) and
[Database Design](04-database-design.md).
