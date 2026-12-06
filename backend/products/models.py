from django.db import models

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


class Stop(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=255)
    image_url = models.URLField(max_length=255, blank=True)
    is_transfer = models.BooleanField(default=False)
    x = models.FloatField()
    y = models.FloatField()
    wheelchair_accessible = models.BooleanField(default=False)
    has_shelter = models.BooleanField(default=False)
    has_bench = models.BooleanField(default=False)
    has_ticket_machine = models.BooleanField(default=False)
    has_display = models.BooleanField(default=False)

    def __str__(self):
        return self.name