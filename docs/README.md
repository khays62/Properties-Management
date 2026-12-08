# OmniProperties Documentation

This directory documents the repository as implemented. It distinguishes
working application behavior from operational requirements and known product
gaps; it does not describe unimplemented features as available.

## Contents

### Product and system design

1. [Project Overview](01-project-overview.md) — purpose, technology, roles,
   and product scope.
2. [Requirements Checklist](02-requirements-checklist.md) — implemented
   capabilities and current limitations.
3. [Permissions Matrix](03-permissions-matrix.md) — role-based access and
   data scope.
4. [Database Design](04-database-design.md) — model inventory, Mermaid ER
   diagram, relationships, constraints, and financial data.
5. [Business Workflows](05-workflows.md) — listing, applications, lease,
   maintenance, finance, renewals, notifications, and reporting.
6. [API Contract](06-api-contract.md) — registered API families and actions.
7. [System Architecture](10-system-architecture.md) — runtime topology,
   backend layers, frontend organization, and request flow.
8. [Frontend Architecture](07-frontend-architecture.md) — routing, feature
   modules, API clients, state, and tests.
9. [Design System](08-design-system.md) — shared UI components and patterns.

### Getting started and operating the system

10. [Installation and Environment](11-installation-and-environment.md) —
    PostgreSQL, backend/frontend setup, variables, and local commands.
11. [User Guide](12-user-guide.md) — practical flows for each business role.
12. [Deployment Guide](13-deployment-guide.md) — Linux VPS, Nginx, Gunicorn,
    releases, scheduler, and operational readiness.
13. [Heroku Deployment Preparation](16-heroku-deployment.md) — Heroku
    backend preparation, Vercel frontend, environment variables, and blockers.
14. [Security](14-security.md) — implemented controls, known risks, and
    production checklist.
15. [Contributing](15-contributing.md) — code organization, tests, migrations,
    and documentation updates.
16. [Development Blueprint](09-development-blueprint.md) — source tree,
    developer commands, and background operations.

## Source-of-truth policy

Implementation details can change. When documentation and code differ, treat
the current model, serializer, permission, selector, service, view, route,
and test as authoritative. Update related documentation in the same change.
For uncertain behavior, describe the gap rather than assuming or promising a
future capability.

## Current documentation warnings

- The audit-log API currently checks allowed business roles but does not
  filter results to the caller's property/team scope.
- Renewal-alert generation has service logic but no shipped scheduled
  management command.
- The repository contains deployment guidance, not a complete VPS
  provisioning or deployment configuration.
