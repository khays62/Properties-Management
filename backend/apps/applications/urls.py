from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    ApplicantEmailVerificationConfirmView,
    ApplicantEmailVerificationSendView,
    ApplicantViewSet,
    RentalApplicationViewSet,
    ScreeningViewSet,
)

app_name = "applications"

router = DefaultRouter()
router.register("applicants", ApplicantViewSet, basename="applicant")
router.register("applications", RentalApplicationViewSet, basename="application")
router.register("screenings", ScreeningViewSet, basename="screening")

urlpatterns = [
    path(
        "applications/email-verification/send/",
        ApplicantEmailVerificationSendView.as_view(),
        name="email-verification-send",
    ),
    path(
        "applications/email-verification/verify/",
        ApplicantEmailVerificationConfirmView.as_view(),
        name="email-verification-verify",
    ),
] + router.urls
