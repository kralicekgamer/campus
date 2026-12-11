from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("products", "0007_route_direction_check")]
    operations = [
        migrations.CreateModel(
            name="NetworkState",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("initialized", models.BooleanField(default=False)),
            ],
        ),
    ]
