from django.core.management import BaseCommand

from apps.listings.services.listing_service import ListingService


class Command(BaseCommand):
    help = "Expire published or paused listings whose expiration time has passed."

    def handle(self, *args, **options) -> None:
        expired = ListingService.expire_due_listings()
        count = len(expired)
        self.stdout.write(
            self.style.SUCCESS(f"Expired {count} listing{'s' if count != 1 else ''}.")
        )
