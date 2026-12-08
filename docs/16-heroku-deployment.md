# Heroku Deployment Preparation

This guide prepares the repository for a Heroku-hosted Django API and a
separately hosted Vite frontend. No Heroku app has been created or deployed as
part of this preparation.

## Deployment layout

- **API:** Django, Gunicorn, PostgreSQL, and WhiteNoise on Heroku.
- **Frontend:** React/Vite build hosted separately on Vercel. This keeps the
  frontend build and static-site hosting independent of the Django dyno.
- **Email:** Resend SMTP.

The root `Procfile`, `requirements.txt`, `.python-version`, and `manage.py`
make Heroku's Python buildpack work with the existing `backend/` directory.
The root management entry point defaults to production settings, including
during Heroku's automatic `collectstatic` build step.

## Environment variables

Set these on the Heroku API app before its first build. Use Heroku Config Vars
or the CLI; do not commit real credentials.

| Variable | Required value |
| --- | --- |
| `DJANGO_SETTINGS_MODULE` | `config.settings.production` |
| `DJANGO_SECRET_KEY` | Unique, randomly generated Django secret |
| `DJANGO_DEBUG` | `False` |
| `DJANGO_ALLOWED_HOSTS` | Heroku API hostname, e.g. `omniproperties-api-1234.herokuapp.com` |
| `DATABASE_URL` | Automatically supplied by the Heroku Postgres add-on; do not set manually |
| `EMAIL_BACKEND` | `django.core.mail.backends.smtp.EmailBackend` |
| `EMAIL_HOST` | `smtp.resend.com` |
| `EMAIL_PORT` | `587` |
| `EMAIL_USE_TLS` | `True` |
| `EMAIL_HOST_USER` | `resend` |
| `EMAIL_HOST_PASSWORD` | Resend API key with SMTP sending permission |
| `DEFAULT_FROM_EMAIL` | Sender address on a domain verified with Resend |
| `FRONTEND_BASE_URL` | HTTPS URL of the deployed Vercel frontend |
| `CORS_ALLOWED_ORIGINS` | Exact frontend origin, e.g. `https://omniproperties.vercel.app` |
| `CSRF_TRUSTED_ORIGINS` | Comma-separated HTTPS frontend and API origins |
| `TIME_ZONE` | `Africa/Mogadishu` |

`SECURE_HSTS_SECONDS` defaults to `31536000` (one year). Production settings
enable HTTPS redirects, secure session/CSRF cookies, HSTS, and Heroku's
forwarded-protocol header handling. `VITE_API_BASE_URL` is a separate
**Vercel build-time** variable set to `https://<api-host>/api/v1/`; it is
public configuration, not a secret.

Generate a secret locally without writing it into the repository:

```powershell
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Configure Heroku variables with values appropriate to the app:

```sh
heroku config:set DJANGO_SETTINGS_MODULE=config.settings.production \
  DJANGO_SECRET_KEY='REPLACE_WITH_GENERATED_SECRET' \
  DJANGO_DEBUG=False \
  DJANGO_ALLOWED_HOSTS='APP_NAME.herokuapp.com' \
  EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend \
  EMAIL_HOST=smtp.resend.com EMAIL_PORT=587 EMAIL_USE_TLS=True \
  EMAIL_HOST_USER=resend EMAIL_HOST_PASSWORD='REPLACE_WITH_RESEND_SMTP_KEY' \
  DEFAULT_FROM_EMAIL='OmniProperties <no-reply@verified-domain.example>' \
  FRONTEND_BASE_URL='https://FRONTEND.vercel.app' \
  CORS_ALLOWED_ORIGINS='https://FRONTEND.vercel.app' \
  CSRF_TRUSTED_ORIGINS='https://APP_NAME.herokuapp.com,https://FRONTEND.vercel.app' \
  TIME_ZONE=Africa/Mogadishu \
  -a APP_NAME
```

Do not paste placeholder values into production. Set `DATABASE_URL` by
attaching a Heroku Postgres add-on; Heroku manages and rotates that value.

## Prepare and deploy when approved

These are deployment steps for a later release; they were **not run** during
preparation.

1. Install and authenticate the Heroku CLI. Create a Heroku app and attach a
   supported Heroku Postgres plan:

   ```sh
   heroku create APP_NAME
   heroku addons:create heroku-postgresql:essential-0 -a APP_NAME
   ```

   Confirm the plan is available to the account and region. Provision a
   production Resend SMTP credential and verify the sender domain.

2. Set the API environment variables from the table above. Confirm the
   Postgres add-on supplied `DATABASE_URL`:

   ```sh
   heroku config -a APP_NAME
   ```

3. From the repository root, add the Heroku Git remote and deploy the
   approved branch:

   ```sh
   heroku git:remote -a APP_NAME
   git push heroku main
   ```

   Heroku installs the root `requirements.txt`, runs Django `collectstatic`
   with WhiteNoise's compressed manifest storage, then runs the `release`
   process in `Procfile` to apply migrations. The `web` process serves
   `config.wsgi:application` with Gunicorn bound to Heroku's `$PORT`.

4. Create the Vercel project using `frontend/` as its root directory. Use
   `npm ci` for install and `npm run build` for build. Set
   `VITE_API_BASE_URL=https://APP_NAME.herokuapp.com/api/v1/`, then deploy the
   frontend.

5. Replace the sample Vercel URL in the Heroku `FRONTEND_BASE_URL`,
   `CORS_ALLOWED_ORIGINS`, and `CSRF_TRUSTED_ORIGINS` values with the final
   frontend origin and redeploy/restart the API.

6. Verify the API health endpoint, authentication, browser CORS, email
   verification, admin static files, listing access, and application
   submission:

   ```sh
   heroku run -a APP_NAME python manage.py check --deploy
   heroku logs --tail -a APP_NAME
   ```

7. Configure Heroku Scheduler for listing expiry, or provide another
   monitored scheduler to run `python manage.py expire_listings` at least
   once per minute.

## Local production checks

Use production-like environment values before running these from the
repository root. The database URL must point to a reachable PostgreSQL
instance for migrations; `check` and `collectstatic` do not require a
successful database query.

```sh
python manage.py check
python manage.py check --deploy
python manage.py collectstatic --noinput
```

The root `requirements.txt` includes the backend's production requirements.
Install them before running these commands:

```sh
python -m pip install -r requirements.txt
```

## Remaining production blockers

- Heroku's local filesystem is ephemeral. Uploaded unit/listing images and
  maintenance attachments must move to durable object storage before real
  users rely on them.
- `python manage.py check --deploy` currently reports existing
  `drf_spectacular` schema warnings (`W001`/`W002`), including APIViews without
  declared schema serializers and unresolved operation/enum names. They do
  not fail Django's deploy check or static collection, but generated OpenAPI
  output should be reviewed before relying on it as a complete API contract.
- `docs/14-security.md` records that audit-log reads are not scoped to the
  caller's property/team. Correct or explicitly accept this exposure before
  production.
- Listing expiry needs the scheduled command above. Renewal-alert generation
  has no shipped management command or scheduler integration.
- Configure and verify PostgreSQL backups/restore, Resend sender-domain
  authentication, production secrets, and Vercel/Heroku CORS origins before
  opening the application to users.

See the [VPS Deployment Guide](13-deployment-guide.md) for the existing
Nginx/Gunicorn deployment target.
