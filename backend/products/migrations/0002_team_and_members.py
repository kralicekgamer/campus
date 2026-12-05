from django.db import migrations, models
import django.db.models.deletion


def add_team(apps, schema_editor):
    Team = apps.get_model("products", "Team")
    TeamMember = apps.get_model("products", "TeamMember")
    team, _ = Team.objects.using(schema_editor.connection.alias).get_or_create(
        name="Kernel Panic"
    )
    members = ["Matěj Adamec", "Ondřej Haluška", "Roman Vítek"]
    for member_name in members:
        TeamMember.objects.using(schema_editor.connection.alias).get_or_create(
            team=team,
            name=member_name,
        )


def remove_team(apps, schema_editor):
    Team = apps.get_model("products", "Team")
    Team.objects.using(schema_editor.connection.alias).filter(
        name="Kernel Panic"
    ).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("products", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="Team",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("name", models.CharField(max_length=100, unique=True)),
            ],
        ),
        migrations.CreateModel(
            name="TeamMember",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("name", models.CharField(max_length=100)),
                (
                    "team",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="members",
                        to="products.team",
                    ),
                ),
            ],
            options={
                "ordering": ["id"],
                "unique_together": {("team", "name")},
            },
        ),
        migrations.RunPython(add_team, remove_team),
    ]
