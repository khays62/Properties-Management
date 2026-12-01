# Security Considerations

This document records security controls visible in the current source and
production responsibilities that remain outside the codebase. It is not a
formal security audit or compliance certification.

## Contents

- [Authentication](#authentication)
- [Authorization and data scope](#authorization-and-data-scope)
- [Validation and workflow integrity](#validation-and-workflow-integrity)
- [Email and account onboarding](#email-and-account-onboarding)
- [File uploads and personal data](#file-uploads-and-personal-data)
- [Configuration and deployment](#configuration-and-deployment)
- [Known risks and gaps](#known-risks-and-gaps)
- [Production security checklist](#production-security-checklist)

## Authentication

- The backend uses a custom Django `User` with unique email login and JWT
  access/refresh tokens from SimpleJWT.
- DRF defaults to JWT authentication and requires an authenticated user
  unless a public view explicitly changes permissions.
- The frontend's shared Axios client attaches bearer access tokens, refreshes
  an expiring access token, and clears the local session when refresh fails.
- Django's configured password validators include similarity, minimum
  length, common-password, and numeric-password validation.
- `createsuperuser` is a system-administration path; it does not make the user
  one of the four business roles.

## Authorization and data scope

Role permissions are supplemented by queryset/object scoping:

- Owners are restricted to their properties.
- Property Managers require active assignments for the property.
- Tenants are restricted to their own related records.
- Accountants are scoped to properties owned by users with an active
  `TeamMembership` for that Accountant.
- Notifications are scoped to the current user.
- Public listing/application endpoints expose only public fields and verified
  application submission data.

The browser's hidden navigation/actions are not a security boundary. The API
must validate role, scope, and workflow state even if the UI provides a
selector or route guard.

## Validation and workflow integrity

- Serializers validate incoming API data; services recheck business
  conditions inside transactional workflows.
- Database constraints protect supported unique keys and numeric/date ranges.
- Financial workflows use decimal values, atomic allocation, and persistent
  reversal history instead of deleting a completed transaction.
- Applicant email verification stores hashed code/token material, uses expiry
  and attempt state, and has configured per-IP rates of 30 send requests/hour
  and 10 verification requests/hour. Each email also has a 60-second resend
  cooldown and a five-incorrect-code limit.
- Uploaded unit/listing images are limited to supported image types and 5 MB.
  Maintenance attachments are restricted to JPG/JPEG/PNG/PDF and 5 MB.

## Email and account onboarding

Development email uses Django's console backend. Production settings reject
that backend, require a configured SMTP host for Django SMTP, and require an
HTTPS `FRONTEND_BASE_URL`. Configure the real provider's SPF, DKIM, and DMARC
policies independently.

Email verification, team invitations, and tenant password-setup links are
security-sensitive. Use the configured production sender, avoid logging
codes/tokens, and do not forward production messages into shared test inboxes.

## File uploads and personal data

Applicant profiles, tenant records, maintenance descriptions, and attachments
can contain personally identifying or sensitive information. Production
operators should:

- restrict access to database backups, application logs, and uploaded files;
- define retention and deletion policy with the data owner;
- avoid public media serving for private maintenance attachments;
- validate storage ACLs, HTTPS delivery, file size/type, and malware scanning
  requirements; and
- ensure logs do not include passwords, OTPs, refresh tokens, or unnecessary
  applicant/tenant details.

The code currently validates selected file extensions and upload size but
does not provide a complete malware scanning or private-media delivery
service.

## Configuration and deployment

- Keep all `.env` files, production credentials, signing keys, and database
  passwords out of Git.
- `VITE_` variables are embedded in client assets; never put secrets in them.
- Set `DJANGO_DEBUG=False`, configure restrictive `DJANGO_ALLOWED_HOSTS`,
  allow only known CORS origins, use HTTPS, and run Gunicorn behind Nginx.
- Use a dedicated PostgreSQL role, private network access, backups, and
  tested restoration.
- Configure monitoring for API errors, auth failures, email failures, upload
  failures, and scheduled commands.

## Known risks and gaps

### Audit-log portfolio scope

The audit API is read-only and restricts access to Owner, Property Manager,
and Accountant roles, but `AuditSelector` currently applies filters without
restricting records to the caller's property/team portfolio. A user with one
of these roles may be able to query audit events outside their portfolio.
Treat this as a pre-production security issue: add and test portfolio-aware
query scoping or explicitly restrict audit access until fixed.

### Other operational gaps

- DRF settings configure throttling for applicant email verification; a
  general API rate-limit policy is not configured in the repository.
- Media storage is filesystem-based by default. Production needs durable
  storage and a reviewed authorization model.
- No Nginx/systemd deployment configuration, backup automation, or incident
  response runbook is included.
- `PropertyAssignment.property_id` is a UUID field rather than a database
  foreign key; keep assignment creation/deactivation logic under review.
- `drf-spectacular` is configured, but schema routes are not exposed.

## Production security checklist

- [ ] Resolve or formally restrict the audit-log cross-portfolio access.
- [ ] Set `DJANGO_DEBUG=False`; verify allowed hosts, CORS, HTTPS, and
  production email settings.
- [ ] Store secrets in a managed secret store or protected service environment.
- [ ] Confirm PostgreSQL network restrictions, least privilege, backups, and
  restore tests.
- [ ] Review authorization tests for every role and ownership/assignment
  boundary.
- [ ] Decide private/public media rules; add malware scanning if required.
- [ ] Establish logging retention, data retention, and incident-response
  procedures.
- [ ] Monitor the listing expiry scheduler and provide a safe renewal-alert
  scheduler before relying on those reminders.

Related references: [Permissions Matrix](03-permissions-matrix.md),
[Database Design](04-database-design.md), and
[Deployment Guide](13-deployment-guide.md).
