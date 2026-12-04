"""Business rules and aggregation queries. Every function takes the user explicitly, so data never leaks."""

from collections import defaultdict
from datetime import date, datetime
from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction
from django.db.models import Count, Sum
from django.db.models.functions import TruncMonth

from .models import Budget, Category, EntryType, Transaction
from .months import add_months, format_month, month_range

ZERO = Decimal("0.00")

DEFAULT_CATEGORIES = [
    # (name, type, color, icon). Muted, ink-like colours that suit the frontend's paper theme.
    ("Food", EntryType.EXPENSE, "#b4533a", "🍔"),
    ("Transport", EntryType.EXPENSE, "#33558b", "🛺"),
    ("Rent", EntryType.EXPENSE, "#5b4e8f", "🏠"),
    ("Bills", EntryType.EXPENSE, "#c08a2e", "💡"),
    ("Shopping", EntryType.EXPENSE, "#8f4b70", "🛍️"),
    ("Health", EntryType.EXPENSE, "#4f7a52", "💊"),
    ("Entertainment", EntryType.EXPENSE, "#6d5a8a", "🎬"),
    ("Education", EntryType.EXPENSE, "#2f6e73", "📚"),
    ("Other", EntryType.EXPENSE, "#7a6a55", "📦"),
    ("Salary", EntryType.INCOME, "#2e6a45", "💼"),
    ("Freelance", EntryType.INCOME, "#3d6f86", "💻"),
    ("Gift", EntryType.INCOME, "#9b3b4a", "🎁"),
    ("Other income", EntryType.INCOME, "#7d8a3a", "💰"),
]


def create_default_categories(user) -> list[Category]:
    return Category.objects.bulk_create(
        Category(user=user, name=name, type=type_, color=color, icon=icon)
        for name, type_, color, icon in DEFAULT_CATEGORIES
    )


def percent(part: Decimal, whole: Decimal) -> float | None:
    if not whole:
        return None
    return float((part / whole * 100).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def money(value) -> str:
    return str((value or ZERO).quantize(Decimal("0.01")))


# ---------------------------------------------------------------- budgets


def spent_by_category(user, month: date) -> dict[int, Decimal]:
    """{category_id: total expenses} for one month, in a single GROUP BY query."""
    start, end = month_range(month)
    rows = (
        Transaction.objects.filter(user=user, type=EntryType.EXPENSE, date__gte=start, date__lt=end)
        .values("category_id")
        .annotate(total=Sum("amount"))
    )
    return {row["category_id"]: row["total"] for row in rows}


def attach_spent(user, budgets) -> list[Budget]:
    """Set .spent and .percent on each budget (one query per distinct month, usually one)."""
    budgets = list(budgets)
    by_month = defaultdict(list)
    for budget in budgets:
        by_month[budget.month].append(budget)
    for month, items in by_month.items():
        spent = spent_by_category(user, month)
        for budget in items:
            budget.spent = spent.get(budget.category_id, ZERO)
            budget.percent = percent(budget.spent, budget.amount)
    return budgets


@transaction.atomic
def copy_previous_budgets(user, month: date) -> list[Budget]:
    """Copy last month's budgets into `month`, skipping categories that already have one."""
    previous = Budget.objects.filter(user=user, month=add_months(month, -1))
    existing = set(Budget.objects.filter(user=user, month=month).values_list("category_id", flat=True))
    to_create = [
        Budget(user=user, category_id=b.category_id, month=month, amount=b.amount)
        for b in previous
        if b.category_id not in existing
    ]
    created = Budget.objects.bulk_create(to_create)
    ids = [b.pk for b in created]
    return list(Budget.objects.filter(pk__in=ids).select_related("category"))


# ---------------------------------------------------------------- summaries


def monthly_summary(user, month: date) -> dict:
    start, end = month_range(month)
    txns = Transaction.objects.filter(user=user, date__gte=start, date__lt=end)

    totals = {row["type"]: row["total"] for row in txns.values("type").annotate(total=Sum("amount"))}
    income = totals.get(EntryType.INCOME, ZERO)
    expenses = totals.get(EntryType.EXPENSE, ZERO)
    balance = income - expenses

    by_category = (
        txns.filter(type=EntryType.EXPENSE)
        .values("category_id", "category__name", "category__color", "category__icon")
        .annotate(total=Sum("amount"), count=Count("id"))
        .order_by("-total")
    )

    budgets = attach_spent(user, Budget.objects.filter(user=user, month=month).select_related("category"))
    budgets.sort(key=lambda b: (-(b.percent or 0), b.category.name))

    return {
        "month": format_month(month),
        "income": money(income),
        "expenses": money(expenses),
        "balance": money(balance),
        "savings_rate": percent(balance, income),
        "transaction_count": txns.count(),
        "by_category": [
            {
                "category_id": row["category_id"],
                "category": row["category__name"],
                "color": row["category__color"],
                "icon": row["category__icon"],
                "total": money(row["total"]),
                "count": row["count"],
            }
            for row in by_category
        ],
        "budgets": [
            {
                "id": b.pk,
                "category_id": b.category_id,
                "category": b.category.name,
                "color": b.category.color,
                "icon": b.category.icon,
                "limit": money(b.amount),
                "spent": money(b.spent),
                "percent": b.percent,
            }
            for b in budgets
        ],
    }


def monthly_trend(user, end_month: date, months: int) -> list[dict]:
    """Income vs expenses for `months` months ending with `end_month`; months with no data are zeros."""
    start = add_months(end_month, -(months - 1))
    rows = (
        Transaction.objects.filter(user=user, date__gte=start, date__lt=add_months(end_month, 1))
        .annotate(month=TruncMonth("date"))
        .values("month", "type")
        .annotate(total=Sum("amount"))
        .order_by("month")
    )
    totals = defaultdict(lambda: {EntryType.INCOME: ZERO, EntryType.EXPENSE: ZERO})
    for row in rows:
        month = row["month"]
        if isinstance(month, datetime):  # some backends return datetimes from TruncMonth
            month = month.date()
        totals[month][row["type"]] = row["total"]

    result = []
    for i in range(months):
        month = add_months(start, i)
        income, expenses = totals[month][EntryType.INCOME], totals[month][EntryType.EXPENSE]
        result.append(
            {
                "month": format_month(month),
                "income": money(income),
                "expenses": money(expenses),
                "balance": money(income - expenses),
            }
        )
    return result
