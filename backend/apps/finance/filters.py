import django_filters
from rest_framework.exceptions import ValidationError

from .models import EntryType, Transaction
from .months import month_range, parse_month


class TransactionFilter(django_filters.FilterSet):
    """?month=2026-12&category=3&type=expense  (plus from/to for date ranges)"""

    month = django_filters.CharFilter(method="filter_month", help_text="YYYY-MM")
    category = django_filters.NumberFilter(field_name="category_id")
    type = django_filters.ChoiceFilter(choices=EntryType.choices)
    date_from = django_filters.DateFilter(field_name="date", lookup_expr="gte", label="from")
    date_to = django_filters.DateFilter(field_name="date", lookup_expr="lte", label="to")

    class Meta:
        model = Transaction
        fields = ["month", "category", "type", "date_from", "date_to"]

    def __init__(self, data=None, *args, **kwargs):
        # Accept the short ?from=&to= names from the README (both are Python keywords, hence the aliases).
        if data is not None:
            data = data.copy()
            for short, long in (("from", "date_from"), ("to", "date_to")):
                if short in data and long not in data:
                    data[long] = data[short]
        super().__init__(data, *args, **kwargs)

    def filter_month(self, queryset, name, value):
        try:
            start, end = month_range(parse_month(value))
        except ValueError as exc:
            raise ValidationError({"month": [str(exc)]}) from exc
        return queryset.filter(date__gte=start, date__lt=end)
