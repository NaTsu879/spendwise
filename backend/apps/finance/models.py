from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator, RegexValidator
from django.db import models

hex_color = RegexValidator(r"^#[0-9a-fA-F]{6}$", "Enter a colour like #f97316.")
positive_money = MinValueValidator(Decimal("0.01"), "Amount must be greater than zero.")


class EntryType(models.TextChoices):
    INCOME = "income", "Income"
    EXPENSE = "expense", "Expense"


class Category(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="categories")
    name = models.CharField(max_length=50)
    type = models.CharField(max_length=7, choices=EntryType.choices)
    color = models.CharField(max_length=7, default="#64748b", validators=[hex_color])
    icon = models.CharField(max_length=16, default="📦", help_text="An emoji.")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["type", "name"]
        verbose_name_plural = "categories"
        constraints = [models.UniqueConstraint(fields=["user", "name"], name="unique_category_name_per_user")]

    def __str__(self):
        return f"{self.icon} {self.name}"


class Transaction(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="transactions")
    # RESTRICT: a category can't be deleted while transactions use it, but deleting the whole user
    # (which cascades to both) still works. PROTECT would block that too.
    category = models.ForeignKey(Category, on_delete=models.RESTRICT, related_name="transactions")
    type = models.CharField(max_length=7, choices=EntryType.choices)
    amount = models.DecimalField(max_digits=12, decimal_places=2, validators=[positive_money])
    date = models.DateField()
    note = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-date", "-id"]
        indexes = [
            models.Index(fields=["user", "date"], name="txn_user_date_idx"),
            models.Index(fields=["user", "category", "date"], name="txn_user_category_date_idx"),
        ]
        constraints = [models.CheckConstraint(condition=models.Q(amount__gt=0), name="txn_amount_positive")]

    def __str__(self):
        return f"{self.date} {self.type} {self.amount}"


class Budget(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="budgets")
    category = models.ForeignKey(Category, on_delete=models.CASCADE, related_name="budgets")
    month = models.DateField(help_text="Always the first day of the month.")
    amount = models.DecimalField(max_digits=12, decimal_places=2, validators=[positive_money])
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-month", "category__name"]
        constraints = [
            models.UniqueConstraint(
                fields=["user", "category", "month"], name="unique_budget_per_category_month"
            ),
            models.CheckConstraint(condition=models.Q(amount__gt=0), name="budget_amount_positive"),
        ]

    def __str__(self):
        return f"{self.category} {self.month:%Y-%m}: {self.amount}"
