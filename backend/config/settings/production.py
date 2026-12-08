import os

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401,F403


if DEBUG:
    raise ImproperlyConfigured(
        "DJANGO_DEBUG must be False when using production settings."
    )

if not DATABASE_URL:
    raise ImproperlyConfigured("DATABASE_URL must be configured in production.")

if not ALLOWED_HOSTS:
    raise ImproperlyConfigured(
        "DJANGO_ALLOWED_HOSTS must contain the deployed host name."
    )

if EMAIL_BACKEND != "django.core.mail.backends.smtp.EmailBackend":
    raise ImproperlyConfigured(
        "Production requires the Django SMTP email backend."
    )

if not all((EMAIL_HOST, EMAIL_HOST_USER, EMAIL_HOST_PASSWORD)):
    raise ImproperlyConfigured(
        "EMAIL_HOST, EMAIL_HOST_USER, and EMAIL_HOST_PASSWORD must be "
        "configured for production email."
    )

if not FRONTEND_BASE_URL.startswith("https://"):
    raise ImproperlyConfigured(
        "FRONTEND_BASE_URL must use HTTPS in production."
    )

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = int(os.getenv("SECURE_HSTS_SECONDS", "31536000"))
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
