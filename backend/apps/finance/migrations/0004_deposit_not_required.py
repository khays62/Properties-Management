from django.db import migrations, models


def mark_zero_deposits_not_required(apps, schema_editor):
    Deposit = apps.get_model("finance", "Deposit")
    Deposit.objects.filter(
        required_amount=0,
        paid_amount=0,
    ).update(status="NOT_REQUIRED")


def restore_zero_deposits_as_paid(apps, schema_editor):
    Deposit = apps.get_model("finance", "Deposit")
    Deposit.objects.filter(
        status="NOT_REQUIRED",
        required_amount=0,
        paid_amount=0,
    ).update(status="PAID")


class Migration(migrations.Migration):
    dependencies = [
        ("finance", "0003_invoice"),
    ]

    operations = [
        migrations.AlterField(
            model_name="deposit",
            name="status",
            field=models.CharField(
                choices=[
                    ("NOT_REQUIRED", "Not Required"),
                    ("PENDING", "Pending"),
                    ("PARTIALLY_PAID", "Partially Paid"),
                    ("PAID", "Paid"),
                    ("PARTIALLY_REFUNDED", "Partially Refunded"),
                    ("REFUNDED", "Refunded"),
                    ("FORFEITED", "Forfeited"),
                ],
                default="PENDING",
                max_length=24,
            ),
        ),
        migrations.RunPython(
            mark_zero_deposits_not_required,
            restore_zero_deposits_as_paid,
        ),
    ]
