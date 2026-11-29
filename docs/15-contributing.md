# Contributing

This guide describes the repository's expected engineering workflow. Keep
changes focused, follow the mandatory stack and architecture, and document
behavior that users or operators rely on.

## Contents

- [Before making a change](#before-making-a-change)
- [Backend conventions](#backend-conventions)
- [Frontend conventions](#frontend-conventions)
- [Database changes](#database-changes)
- [Tests and validation](#tests-and-validation)
- [Documentation updates](#documentation-updates)
- [Pull request checklist](#pull-request-checklist)

## Before making a change

1. Read the relevant source, tests, and applicable instructions in
   `.github/copilot-instructions.md`.
2. Confirm the requested behavior against the current implementation and
   identify related permissions, serializers, selectors, services, and UI
   call sites.
3. Check `git status` before editing. Preserve unrelated worktree changes.
4. Keep the change limited to the requested behavior and directly dependent
   code/documentation.

## Backend conventions

- Use Python, Django, Django REST Framework, and PostgreSQL. Do not substitute
  the required backend or database technology.
- Keep each domain's logic within its existing Django app.
- Preserve the layer responsibilities: models, serializers, permission
  classes, selectors, services, views/ViewSets, and tests.
- Put complex workflows, transaction boundaries, and side effects in
  services; do not place business workflows in views, serializers, signals,
  or `save()` methods.
- Enforce both role and record/property scope on the server. A frontend
  control is not authorization.
- Use UUID primary keys, `DecimalField` for money, timezone-aware timestamps,
  explicit `related_name`, database constraints, indexes, and committed
  migrations consistent with existing patterns.
- Surface validation and operational errors rather than silently returning
  success-shaped fallbacks.

## Frontend conventions

- Use React functional components and TypeScript.
- Keep domain UI/API/hooks/types/tests in the corresponding
  `frontend/src/features/<feature>/` module.
- Reuse shared components, design tokens, form fields, and feedback states.
- Use TanStack Query for server state, the shared Axios client for requests,
  React Hook Form and Zod for forms.
- Keep `VITE_` variables non-secret; they are part of the browser build.
- Display human-readable labels rather than raw UUIDs where the API supplies
  the related name/reference.
- Keep loading, error, empty, success, keyboard, and responsive states
  consistent with existing UI.

## Database changes

1. Update models and validators/constraints.
2. Create and review migrations.
3. Test migration application and relevant data transitions.
4. Avoid rewriting or deleting financial history unless the domain workflow
   explicitly requires a reversible, audited state transition.
5. Run `python manage.py makemigrations --check --dry-run` before submitting.

See [Database Design](04-database-design.md) for existing entities and
integrity rules.

## Tests and validation

Add focused tests for changed behavior and important edge cases. Run the
smallest relevant test group first, then lint/build or broader suites when the
change affects shared code.

Backend, from `backend/`:

```sh
python manage.py check
python manage.py test
python manage.py makemigrations --check --dry-run
```

Frontend, from `frontend/`:

```sh
npm run test
npm run lint
npm run build
npm run test:e2e
```

Document any validation that could not be run and the reason.

## Documentation updates

Update the root README and relevant files in `docs/` when a change affects:

- installation or environment variables;
- roles, permissions, or data scope;
- API paths, request/response behavior, or error semantics;
- domain statuses or business workflows;
- database schema or relationships;
- user-facing navigation/interaction; or
- production operations and scheduled jobs.

Write clear professional English in the project documentation, use relative
internal links, and clearly label planned/unavailable behavior. Do not
document an endpoint, field, or workflow unless it exists in the source.

## Pull request checklist

- [ ] The change is focused and preserves unrelated work.
- [ ] Authorization and data-scope behavior are tested.
- [ ] Business workflows are implemented in services.
- [ ] Migrations and constraints are reviewed where applicable.
- [ ] Relevant backend/frontend tests and checks pass.
- [ ] Documentation and examples match the source.
- [ ] No secrets, personal data, generated files, or local environment files
  are included.
- [ ] Known limitations and unrun validation are stated in the PR description.
