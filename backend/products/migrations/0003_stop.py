from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("products", "0002_team_and_members"),
    ]

    operations = [
        migrations.CreateModel(
            name="Stop",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("name", models.CharField(max_length=255)),
                ("image_url", models.URLField(blank=True, max_length=255)),
                ("is_transfer", models.BooleanField(default=False)),
                ("x", models.FloatField()),
                ("y", models.FloatField()),
                ("wheelchair_accessible", models.BooleanField(default=False)),
                ("has_shelter", models.BooleanField(default=False)),
                ("has_bench", models.BooleanField(default=False)),
                ("has_ticket_machine", models.BooleanField(default=False)),
                ("has_display", models.BooleanField(default=False)),
            ],
        ),
    ]
