from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("products", "0003_stop"),
    ]

    operations = [
        migrations.AlterField(
            model_name="stop",
            name="image_url",
            field=models.CharField(blank=True, max_length=255, null=True),
        ),
        migrations.AlterField(
            model_name="stop",
            name="x",
            field=models.FloatField(blank=True, null=True),
        ),
        migrations.AlterField(
            model_name="stop",
            name="y",
            field=models.FloatField(blank=True, null=True),
        ),
    ]
