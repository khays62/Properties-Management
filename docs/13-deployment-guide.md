# Deployment Guide

This document is an operational guide for the supported Linux VPS target. It
does not claim that the repository contains production-ready server
configuration.

## Contents

- [Deployment status](#deployment-status)
- [Target topology](#target-topology)
- [Pre-deployment checklist](#pre-deployment-checklist)
- [Build and release procedure](#build-and-release-procedure)
- [Gunicorn and Nginx responsibilities](#gunicorn-and-nginx-responsibilities)
- [Scheduled work](#scheduled-work)
- [Post-deployment verification](#post-deployment-verification)
- [Operations and recovery](#operations-and-recovery)

## Deployment status

The application stack targets a Linux VPS with PostgreSQL, Gunicorn, and
Nginx. The repository currently has no ready-to-apply Nginx configuration,
systemd unit, TLS automation, backup scripts, or deployment pipeline. Treat
the steps below as a deployment blueprint that must be adapted and reviewed
for the actual server.

## Target topology

```mermaid
flowchart LR
    Client[Browser]
    Nginx[Nginx with HTTPS]
    SPA[Built React assets]
    Gunicorn[Gunicorn on loopback]
    Django[Django and DRF]
    Postgres[(PostgreSQL)]
    SMTP[Production email service]
    Cron[Linux scheduler]

    Client --> Nginx
    Nginx --> SPA
    Nginx -->|/api/v1/ and /admin/| Gunicorn
    Gunicorn --> Django
    Django --> Postgres
    Django --> SMTP
    Cron -->|expire_listings| Django
```

Use private networking for PostgreSQL and bind Gunicorn to loopback or a
private interface behind Nginx. Do not expose Django's development server to
the public Internet.

## Pre-deployment checklist

- [ ] A supported Linux host, DNS, firewall policy, and HTTPS certificate are
  prepared.
- [ ] PostgreSQL is provisioned with a dedicated least-privilege database
  role, private network access, automated backups, and tested restore steps.
- [ ] A unique strong `DJANGO_SECRET_KEY` and database/email credentials are
  stored outside source control.
- [ ] `DJANGO_SETTINGS_MODULE=config.settings.production` is selected and
  `DJANGO_DEBUG=False`.
- [ ] `DJANGO_ALLOWED_HOSTS` contains only the deployed hostnames.
- [ ] `CORS_ALLOWED_ORIGINS` is restricted to the real frontend origin.
- [ ] `FRONTEND_BASE_URL` uses HTTPS and points at the public frontend.
- [ ] A production email backend is configured. The production settings reject
  the console email backend and require HTTPS frontend links.
- [ ] Static and uploaded media paths have persistent storage and a reviewed
  access policy. Maintenance attachments and profile/application files may
  contain personal information; do not make private files public by default.
- [ ] The audit-log cross-portfolio access issue described in
  [Security](14-security.md) has been reviewed and accepted or corrected
  before production.
- [ ] A scheduler is prepared for listing expiration; renewal-alert generation
  needs an operational invocation because no management command is shipped.

## Build and release procedure

Use a release process that can be repeated and rolled back. Example commands
from the repository:

```sh
# Backend environment
cd backend
python -m venv .venv
. .venv/bin/activate
pip install -r requirements/production.txt

# Configure the service environment securely, then run controlled checks
DJANGO_SETTINGS_MODULE=config.settings.production python manage.py check --deploy
DJANGO_SETTINGS_MODULE=config.settings.production python manage.py migrate
DJANGO_SETTINGS_MODULE=config.settings.production python manage.py collectstatic --noinput

# Frontend build (configure VITE_API_BASE_URL before building)
cd ../frontend
npm ci
npm run lint
npm run test
npm run build
```

The production frontend build uses `VITE_API_BASE_URL` at build time. Prefer a
same-origin API base such as `/api/v1/` when Nginx serves both frontend and
API. `VITE_` values are public browser configuration and must never contain
credentials.

After migrations/static collection, restart the Gunicorn service through the
chosen process supervisor and publish the frontend `dist/` output. Back up
before schema-changing releases and ensure migrations remain compatible with
the deployed code during rollout.

## Gunicorn and Nginx responsibilities

The WSGI entry point is `config.wsgi:application`. The production requirements
include Gunicorn. A representative command shape is:

```sh
gunicorn config.wsgi:application --bind 127.0.0.1:8000
```

Configure worker count/timeouts based on measured server capacity; this
command is not a complete process-supervisor configuration.

Nginx must be configured to:

- terminate HTTPS and set appropriate proxy headers;
- serve the Vite build output and return the SPA entry point for client-side
  routes;
- proxy `/api/v1/` and `/admin/` to Gunicorn without changing API paths;
- serve collected static files and handle media according to its access
  policy; and
- set request/body size limits that are compatible with validated uploads.

There is no checked-in Nginx sample. Review deployment-specific directives
with the system administrator before exposure to the public Internet.

## Scheduled work

Listing expiry requires:

```sh
cd /path/to/omniproperties/backend
/path/to/venv/bin/python manage.py expire_listings
```

Schedule it at least once per minute. Example cron entry:

```cron
* * * * * cd /path/to/omniproperties/backend && /path/to/venv/bin/python manage.py expire_listings >> /path/to/logs/listing-expiry.log 2>&1
```

The public listing API and application service also check the expiry timestamp
immediately, so a delayed scheduler does not leave an expired listing
available to new applicants. The command persists the status/unit updates.

`RenewalService.generate_renewal_alerts()` exists, but no scheduled management
command is included. Do not claim automatic renewal reminders are operational
until an invocation mechanism and monitoring are configured.

## Post-deployment verification

1. Confirm `/api/v1/health/` responds successfully through HTTPS.
2. Confirm login, token refresh, profile access, and role-scoped access.
3. Verify that public listing pages and application email verification work.
4. Confirm transactional email delivery using a non-production test account.
5. Confirm the frontend's direct routes refresh correctly through Nginx.
6. Verify static/media behavior without exposing private uploads.
7. Confirm migrations applied, expected static assets collected, and
   PostgreSQL backup/restore procedure is documented.
8. Confirm listing-expiration job logs and alerts are monitored.

## Operations and recovery

- Run services as non-root OS users with narrowly scoped filesystem and
  database privileges.
- Monitor Gunicorn, Django, Nginx, PostgreSQL, email delivery, scheduler
  failures, disk usage, and backup completion.
- Keep secrets out of logs, command histories, and frontend bundles.
- Before a rollback, assess whether the current database schema is compatible
  with the previous release. Do not delete migration history to roll back.
- Document restoration and incident response for the actual host, storage,
  database, and email provider.

See [Installation and Environment](11-installation-and-environment.md),
[System Architecture](10-system-architecture.md), and
[Security](14-security.md).
