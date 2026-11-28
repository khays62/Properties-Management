import secrets
from datetime import timedelta

from django.contrib.auth.hashers import check_password, make_password
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import Throttled, ValidationError

from ..models import ApplicantEmailVerification


class ApplicantEmailVerificationService:
    CODE_TTL = timedelta(minutes=10)
    TOKEN_TTL = timedelta(hours=1)
    RESEND_COOLDOWN = timedelta(seconds=60)
    MAX_ATTEMPTS = 5

    @classmethod
    def issue_system_verified_token(cls, *, email: str) -> str:
        normalized_email = email.strip().lower()
        now = timezone.now()
        token = secrets.token_urlsafe(32)
        ApplicantEmailVerification.objects.create(
            email=normalized_email,
            code_hash=make_password(secrets.token_urlsafe(32)),
            verification_token_hash=make_password(token),
            expires_at=now,
            verification_expires_at=now + cls.TOKEN_TTL,
            verified_at=now,
        )
        return token

    @classmethod
    def send_code(cls, *, email: str) -> None:
        normalized_email = email.strip().lower()
        now = timezone.now()

        with transaction.atomic():
            latest = (
                ApplicantEmailVerification.objects.select_for_update()
                .filter(email__iexact=normalized_email)
                .order_by("-created_at")
                .first()
            )
            if latest is not None:
                wait = cls.RESEND_COOLDOWN - (now - latest.created_at)
                if wait.total_seconds() > 0:
                    raise Throttled(wait=wait.total_seconds())

            ApplicantEmailVerification.objects.filter(
                email__iexact=normalized_email,
                consumed_at__isnull=True,
                expires_at__gt=now,
            ).update(expires_at=now, verification_expires_at=now)

            code = f"{secrets.randbelow(1_000_000):06d}"
            ApplicantEmailVerification.objects.create(
                email=normalized_email,
                code_hash=make_password(code),
                expires_at=now + cls.CODE_TTL,
            )
            sent = send_mail(
                subject="Verify your email for OmniProperties",
                message=(
                    f"Your OmniProperties email verification code is {code}.\n\n"
                    "Enter this code on the rental application form. "
                    "It expires in 10 minutes. Do not share this code with anyone."
                ),
                from_email=None,
                recipient_list=[normalized_email],
                fail_silently=False,
            )
            if sent != 1:
                raise RuntimeError("Applicant email verification code was not sent.")

    @classmethod
    def verify_code(cls, *, email: str, code: str) -> str:
        normalized_email = email.strip().lower()
        now = timezone.now()
        token = secrets.token_urlsafe(32)
        error = None

        with transaction.atomic():
            verification = (
                ApplicantEmailVerification.objects.select_for_update()
                .filter(
                    email__iexact=normalized_email,
                    expires_at__gt=now,
                    consumed_at__isnull=True,
                )
                .order_by("-created_at")
                .first()
            )
            if verification is None or verification.verified_at is not None:
                error = "The verification code is invalid or expired."
            elif verification.attempts >= cls.MAX_ATTEMPTS:
                error = "Too many incorrect codes. Request a new code."
            elif not check_password(code, verification.code_hash):
                verification.attempts += 1
                update_fields = ["attempts", "updated_at"]
                if verification.attempts >= cls.MAX_ATTEMPTS:
                    verification.expires_at = now
                    update_fields.append("expires_at")
                verification.save(update_fields=update_fields)
                error = "The verification code is invalid or expired."
            else:
                verification.verified_at = now
                verification.verification_token_hash = make_password(token)
                verification.verification_expires_at = now + cls.TOKEN_TTL
                verification.save(
                    update_fields=[
                        "verified_at",
                        "verification_token_hash",
                        "verification_expires_at",
                        "updated_at",
                    ]
                )

        if error is not None:
            raise ValidationError({"code": error})
        return token

    @classmethod
    def consume_verification(cls, *, email: str, token: str) -> None:
        normalized_email = email.strip().lower()
        now = timezone.now()
        verification = (
            ApplicantEmailVerification.objects.select_for_update()
            .filter(
                email__iexact=normalized_email,
                verified_at__isnull=False,
                consumed_at__isnull=True,
                verification_expires_at__gt=now,
            )
            .order_by("-created_at")
            .first()
        )
        if verification is None or not check_password(
            token,
            verification.verification_token_hash,
        ):
            raise ValidationError(
                {"email": "Verify this email before submitting the application."}
            )

        verification.consumed_at = now
        verification.save(update_fields=["consumed_at", "updated_at"])
