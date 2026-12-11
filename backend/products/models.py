from django.db import models
from django.db.models.lookups import In

class Product(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=100)
    cost = models.IntegerField()

    class Meta:
        db_table = "product"


class Team(models.Model):
    name = models.CharField(max_length=100, unique=True)

    def __str__(self):
        return self.name


class TeamMember(models.Model):
    team = models.ForeignKey(Team, related_name="members", on_delete=models.CASCADE)
    name = models.CharField(max_length=100)

    class Meta:
        ordering = ["id"]
        unique_together = [("team", "name")]

    def __str__(self):
        return self.name


class NetworkState(models.Model):
    initialized = models.BooleanField(default=False)


class Stop(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=255)
    # CharField: seeded images use relative paths like /images/stops/x.jpg
    image_url = models.CharField(max_length=255, null=True, blank=True)
    is_transfer = models.BooleanField(default=False)
    # null: the public API (Swagger) does not send coordinates
    x = models.FloatField(null=True, blank=True)
    y = models.FloatField(null=True, blank=True)
    wheelchair_accessible = models.BooleanField(default=False)
    has_shelter = models.BooleanField(default=False)
    has_bench = models.BooleanField(default=False)
    has_ticket_machine = models.BooleanField(default=False)
    has_display = models.BooleanField(default=False)
    # Own extension, not in the assignment: seeded from data/stop_features.csv
    has_wifi = models.BooleanField(default=False)
    is_on_request = models.BooleanField(default=False)

    def __str__(self):
        return self.name


class Line(models.Model):
    number = models.CharField(max_length=20, unique=True)
    name = models.CharField(max_length=255)
    type = models.CharField(max_length=50)
    color = models.CharField(max_length=7)

    class Meta:
        ordering = ["number"]

    def __str__(self):
        return f"{self.number} {self.name}"


class BinaryText(models.Func):
    """Compares text byte for byte. MySQL's default collation ignores letter case,
    so there the value is cast to BINARY; SQLite already compares exactly."""

    arity = 1
    template = "%(expressions)s"
    output_field = models.CharField()

    def as_mysql(self, compiler, connection, **extra_context):
        return super().as_sql(
            compiler, connection, template="CAST(%(expressions)s AS BINARY)", **extra_context
        )


class Route(models.Model):
    """One direction of a line; its stops are kept in RouteStop."""

    OUTBOUND = "outbound"
    INBOUND = "inbound"
    DIRECTION_CHOICES = [(OUTBOUND, "Outbound"), (INBOUND, "Inbound")]

    line = models.ForeignKey(Line, related_name="routes", on_delete=models.CASCADE)
    # max_length > 8: MySQL silently trims trailing spaces that do not fit, so with 8
    # "outbound " would be stored as "outbound" instead of being rejected.
    direction = models.CharField(max_length=16, choices=DIRECTION_CHOICES)
    stops = models.ManyToManyField(Stop, through="RouteStop", related_name="routes")

    class Meta:
        ordering = ["line_id", "-direction"]  # outbound before inbound
        constraints = [
            models.UniqueConstraint(fields=["line", "direction"], name="unique_route_direction"),
            # Enforced by the database itself, not only by Django's choices.
            models.CheckConstraint(
                condition=In(BinaryText("direction"), ["outbound", "inbound"]),
                name="route_direction_outbound_or_inbound",
            ),
        ]

    def __str__(self):
        return f"{self.line.number} {self.direction}"


class RouteStop(models.Model):
    """A stop on a route with its position (1 = first stop)."""

    route = models.ForeignKey(Route, related_name="route_stops", on_delete=models.CASCADE)
    stop = models.ForeignKey(Stop, related_name="route_stops", on_delete=models.CASCADE)
    position = models.PositiveIntegerField()

    class Meta:
        ordering = ["route_id", "position"]
        constraints = [
            models.UniqueConstraint(fields=["route", "position"], name="unique_route_position"),
        ]

    def __str__(self):
        return f"{self.route} #{self.position}: {self.stop.name}"
