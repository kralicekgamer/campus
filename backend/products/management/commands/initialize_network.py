from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction

from products.models import Line, NetworkState, Stop


class Command(BaseCommand):
    help = "Seed a new database once. Preserve existing networks, including empty ones."

    @transaction.atomic
    def handle(self, *args, **options):
        state, _ = NetworkState.objects.select_for_update().get_or_create(pk=1)
        if state.initialized:
            return
        if not (Stop.objects.exists() or Line.objects.exists()):
            call_command("seed_stops", stdout=self.stdout)
            call_command("seed_lines", stdout=self.stdout)
        state.initialized = True
        state.save()
