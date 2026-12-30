from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction

from products.models import Line, NetworkState, Stop

from .seed_trips import IncompatibleNetwork


class Command(BaseCommand):
    help = "Seed a new database once. Preserve existing networks, including empty ones."

    @transaction.atomic
    def handle(self, *args, **options):
        state, _ = NetworkState.objects.select_for_update().get_or_create(pk=1)
        if state.initialized and state.timetable_initialized:
            return
        if not state.initialized and not (Stop.objects.exists() or Line.objects.exists()):
            call_command("seed_stops", stdout=self.stdout)
            call_command("seed_lines", stdout=self.stdout)
        try:
            call_command("seed_trips", stdout=self.stdout)
        except IncompatibleNetwork as exc:
            self.stdout.write(str(exc))
        state.timetable_initialized = True
        state.initialized = True
        state.save()
