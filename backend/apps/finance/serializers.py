from decimal import Decimal

from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from .models import Budget, Category, EntryType, Transaction
from .months import format_month, parse_month


class UserCategoryField(serializers.PrimaryKeyRelatedField):
    """A category id that must belong to the requesting user (others look like they don't exist)."""

    def get_queryset(self):
        return Category.objects.filter(user=self.context["request"].user)


@extend_schema_field({"type": "string", "pattern": r"^\d{4}-\d{2}$", "example": "2026-12"})
class MonthField(serializers.Field):
    """Accepts '2026-12' (or a full date) and always stores the first day of the month."""

    default_error_messages = {"invalid": "Use the format YYYY-MM."}

    def to_internal_value(self, data):
        try:
            return parse_month(str(data))
        except ValueError as exc:
            raise serializers.ValidationError(str(exc)) from exc

    def to_representation(self, value):
        return format_month(value)


MONEY = {"max_digits": 12, "decimal_places": 2, "min_value": Decimal("0.01")}


class CategorySerializer(serializers.ModelSerializer):
    transaction_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = ["id", "name", "type", "color", "icon", "transaction_count"]

    def validate_name(self, value):
        value = value.strip()
        clash = Category.objects.filter(user=self.context["request"].user, name__iexact=value)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("You already have a category with this name.")
        return value

    def validate_type(self, value):
        if self.instance and value != self.instance.type and self.instance.transactions.exists():
            raise serializers.ValidationError(
                "This category already has transactions, so its type can't change."
            )
        return value


class CategorySummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "type", "color", "icon"]


class TransactionSerializer(serializers.ModelSerializer):
    category = CategorySummarySerializer(read_only=True)
    category_id = UserCategoryField(source="category", write_only=True)
    type = serializers.ChoiceField(
        choices=EntryType.choices,
        required=False,
        help_text="Optional: defaults to the category's type, and must match it.",
    )
    amount = serializers.DecimalField(**MONEY)

    class Meta:
        model = Transaction
        fields = ["id", "type", "amount", "category", "category_id", "date", "note", "created_at"]
        read_only_fields = ["id", "created_at"]

    def validate(self, attrs):
        category = attrs.get("category") or (self.instance.category if self.instance else None)
        entry_type = attrs.get("type") or (
            self.instance.type if self.instance and "category" not in attrs else category.type
        )
        if entry_type != category.type:
            raise serializers.ValidationError(
                {"category_id": [f"'{category.name}' is an {category.type} category, not {entry_type}."]}
            )
        attrs["type"] = entry_type
        return attrs


class BudgetSerializer(serializers.ModelSerializer):
    category = CategorySummarySerializer(read_only=True)
    category_id = UserCategoryField(source="category", write_only=True)
    month = MonthField()
    amount = serializers.DecimalField(**MONEY)
    spent = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    percent = serializers.FloatField(read_only=True, allow_null=True)

    class Meta:
        model = Budget
        fields = ["id", "category", "category_id", "month", "amount", "spent", "percent"]
        read_only_fields = ["id"]

    def validate_category_id(self, category):
        if category.type != EntryType.EXPENSE:
            raise serializers.ValidationError("Budgets can only be set for expense categories.")
        return category

    def validate(self, attrs):
        user = self.context["request"].user
        category = attrs.get("category", getattr(self.instance, "category", None))
        month = attrs.get("month", getattr(self.instance, "month", None))
        clash = Budget.objects.filter(user=user, category=category, month=month)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError(
                {"category_id": [f"There's already a {category.name} budget for {format_month(month)}."]}
            )
        return attrs


class CopyBudgetsSerializer(serializers.Serializer):
    month = MonthField(required=False, help_text="Month to copy into (default: this month).")


class MonthTotalsSerializer(serializers.Serializer):
    month = serializers.CharField()
    income = serializers.DecimalField(max_digits=14, decimal_places=2)
    expenses = serializers.DecimalField(max_digits=14, decimal_places=2)
    balance = serializers.DecimalField(max_digits=14, decimal_places=2)


class CategoryTotalSerializer(serializers.Serializer):
    category_id = serializers.IntegerField()
    category = serializers.CharField()
    color = serializers.CharField()
    icon = serializers.CharField()
    total = serializers.DecimalField(max_digits=14, decimal_places=2)
    count = serializers.IntegerField()


class BudgetProgressSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    category_id = serializers.IntegerField()
    category = serializers.CharField()
    color = serializers.CharField()
    icon = serializers.CharField()
    limit = serializers.DecimalField(max_digits=12, decimal_places=2)
    spent = serializers.DecimalField(max_digits=14, decimal_places=2)
    percent = serializers.FloatField(allow_null=True)


class SummarySerializer(MonthTotalsSerializer):
    """Shape of GET /api/summary/ (documentation only)."""

    savings_rate = serializers.FloatField(allow_null=True)
    transaction_count = serializers.IntegerField()
    by_category = CategoryTotalSerializer(many=True)
    budgets = BudgetProgressSerializer(many=True)
