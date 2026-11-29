# Installation and Environment

Use this guide to set up a local development environment. The backend
requires PostgreSQL; SQLite is not supported.

## Contents

- [Prerequisites](#prerequisites)
- [Create a PostgreSQL database](#create-a-postgresql-database)
- [Install the backend](#install-the-backend)
- [Configure the backend](#configure-the-backend)
- [Install the frontend](#install-the-frontend)
- [Run both applications](#run-both-applications)
- [Test and build](#test-and-build)
- [Common setup issues](#common-setup-issues)

## Prerequisites

- Python 3.10 or newer.
- PostgreSQL server and a database/user for the application.
- Node.js and npm for frontend dependencies, tests, and builds.
- Git.

The exact Python/Node versions should be kept compatible with the dependency
manifests. PostgreSQL is the only supported Django database engine.

## Create a PostgreSQL database

Create a dedicated database role and database using your PostgreSQL
administration method. Example SQL (choose a strong local password):

```sql
CREATE ROLE omniproperties LOGIN PASSWORD 'replace-with-a-local-password';
CREATE DATABASE omniproperties OWNER omniproperties;
```

Do not use this example password in production. The connection values are
configured in `backend/.env`.

## Install the backend

From the repository root, create a virtual environment and install the
development requirements:

### Windows PowerShell

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements\development.txt
Copy-Item .env.example .env
```

If PowerShell prevents virtual-environment activation, follow your machine's
Python/PowerShell execution policy rather than changing project scripts.

### Linux or macOS shell

```sh
cd backend
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements/development.txt
cp .env.example .env
```

## Configure the backend

Edit `backend/.env`:

| Variable | Purpose | Local example |
| --- | --- | --- |
| `DJANGO_SECRET_KEY` | Django cryptographic signing key | Generate a unique random key. |
| `DJANGO_DEBUG` | Development debug mode | `True` locally; must be `False` in production. |
| `DJANGO_ALLOWED_HOSTS` | Allowed Host header values | `localhost,127.0.0.1` |
| `TIME_ZONE` | Application timezone | `Africa/Mogadishu` |
| `POSTGRES_DB` | PostgreSQL database | `omniproperties` |
| `POSTGRES_USER` | Database user | `omniproperties` |
| `POSTGRES_PASSWORD` | Database password | Local secret |
| `POSTGRES_HOST` | Database host | `localhost` |
| `POSTGRES_PORT` | Database port | `5432` |
| `CORS_ALLOWED_ORIGINS` | Allowed browser origins | `http://localhost:5173,http://127.0.0.1:5173` |
| `CORS_ALLOW_CREDENTIALS` | Credentialed CORS behavior | `True` |
| `STATIC_ROOT`, `MEDIA_ROOT` | Collected/static and uploaded file paths | Defaults under `backend/` |
| `EMAIL_BACKEND` | Email delivery backend | Console backend locally |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS` | SMTP server configuration | Used when SMTP is selected |
| `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | SMTP credentials | Local empty values for console backend |
| `DEFAULT_FROM_EMAIL` | Sender address | `no-reply@omniproperties.local` |
| `FRONTEND_BASE_URL` | Link base for frontend email links | `http://localhost:5173` |
| `PASSWORD_RESET_TIMEOUT` | Django password token timeout, seconds | `86400` |

Backend settings load `backend/.env` directly. `USE_TZ=True` is set in Django
settings: timestamps are timezone-aware and stored in UTC; `TIME_ZONE`
controls application-local calendar behavior.

Apply migrations and start Django:

```sh
python manage.py migrate
python manage.py runserver
```

Create a Django superuser if you need the admin site:

```sh
python manage.py createsuperuser
```

A Django superuser is a system administrator, not an Owner business account.
The repository does not provide public Owner self-registration. Create an
Owner through the authorized account-provisioning/admin workflow; do not
assume that `is_superuser` assigns the `OWNER` role.

For local development, email content is printed by Django's console email
backend. OTPs, team invitations, and tenant password-setup messages can be
read in the backend process output.

## Install the frontend

From a second terminal:

### Windows PowerShell

```powershell
cd frontend
npm ci
```

### Linux or macOS shell

```sh
cd frontend
npm ci
```

Create `frontend/.env.local`:

```dotenv
VITE_API_BASE_URL=/api/v1/
VITE_API_PROXY_TARGET=http://127.0.0.1:8000
```

The API base URL is required by the shared Axios client. The proxy target is
optional and defaults to `http://127.0.0.1:8000`. Vite reads its environment
from the frontend project root; the repository-root `.env.example` is not
automatically loaded by the Vite process.

## Run both applications

1. Start PostgreSQL.
2. From `backend/`, activate the virtual environment and run:

   ```sh
   python manage.py runserver
   ```

3. From `frontend/`, run:

   ```sh
   npm run dev
   ```

4. Open the Vite URL (normally `http://127.0.0.1:5173`).

The backend API base is `http://127.0.0.1:8000/api/v1/`, and the health
endpoint is `/api/v1/health/`. The Vite proxy forwards browser `/api` requests
to the Django development server.

## Test and build

From `backend/`:

```sh
python manage.py check
python manage.py test
python manage.py makemigrations --check --dry-run
```

From `frontend/`:

```sh
npm run test
npm run lint
npm run build
npm run test:e2e
```

The E2E suite uses Playwright Chromium and defaults to
`http://127.0.0.1:5173`; it requires a running API/UI and expected test data.
See [Development Blueprint](09-development-blueprint.md).

## Common setup issues

| Symptom | Check |
| --- | --- |
| Django says `DJANGO_SECRET_KEY` is missing | Create `backend/.env` from `backend/.env.example` and set a non-empty key. |
| PostgreSQL settings are missing or connection fails | Confirm PostgreSQL is running and `POSTGRES_*` matches the database and role. |
| Browser shows API `401` | Sign in again; verify access/refresh token responses and frontend API base URL. |
| Browser shows API `403` | The account may lack the role or record/property scope required for that action. |
| Email appears not to send | The development console backend writes messages to the backend terminal. |
| Frontend reports missing `VITE_API_BASE_URL` | Add it to `frontend/.env.local` and restart Vite. |
| Frontend API requests cannot reach Django | Check Django is running and `VITE_API_PROXY_TARGET` points to it. |

For application-specific access rules, see
[Permissions Matrix](03-permissions-matrix.md); for business behavior, see
[Business Workflows](05-workflows.md).
