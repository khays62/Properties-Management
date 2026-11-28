from django.db import transaction

from apps.accounts.models import User, UserProfile


class UserProfileService:
    @staticmethod
    def get_profile(*, user: User) -> UserProfile:
        profile, _ = UserProfile.objects.get_or_create(user=user)
        return profile

    @staticmethod
    def update_profile(
        *,
        user: User,
        values: dict[str, object],
    ) -> UserProfile:
        profile_values = dict(values)
        user_values = profile_values.pop("user", {})

        with transaction.atomic():
            if user_values:
                for field, value in user_values.items():
                    setattr(user, field, value)
                user.save()

            profile = UserProfile.objects.select_for_update().get(user=user)
            for field, value in profile_values.items():
                setattr(profile, field, value)
            if profile_values:
                profile.save()

        return profile
