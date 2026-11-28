from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import User, UserProfile
from common.constants import UserRole


class CurrentUserProfileApiTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="owner@example.com",
            password="test-password",
            role=UserRole.OWNER,
        )
        self.client.force_authenticate(self.user)

    def test_profile_read_creates_and_returns_current_users_profile(self):
        response = self.client.get(reverse("accounts:profile"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["email"], self.user.email)
        self.assertEqual(response.data["role"], UserRole.OWNER)
        self.assertTrue(UserProfile.objects.filter(user=self.user).exists())

    def test_profile_update_saves_user_and_contact_fields(self):
        response = self.client.patch(
            reverse("accounts:profile"),
            {
                "first_name": "Ayaan",
                "last_name": "Owner",
                "phone_number": "+252610000000",
                "address": "10 Harbor Road",
                "city": "Mogadishu",
                "country": "Somalia",
                "date_of_birth": "1990-04-12",
                "emergency_contact": "Amina · +252610000001",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK, response.data)
        self.user.refresh_from_db()
        profile = UserProfile.objects.get(user=self.user)
        self.assertEqual(self.user.first_name, "Ayaan")
        self.assertEqual(self.user.last_name, "Owner")
        self.assertEqual(self.user.phone_number, "+252610000000")
        self.assertEqual(profile.address, "10 Harbor Road")
        self.assertEqual(profile.date_of_birth.isoformat(), "1990-04-12")
        self.assertEqual(response.data["first_name"], "Ayaan")

    def test_profile_requires_authentication(self):
        self.client.force_authenticate(None)

        response = self.client.get(reverse("accounts:profile"))

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
