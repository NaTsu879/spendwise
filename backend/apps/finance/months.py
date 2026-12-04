"""Small helpers for working with calendar months (always represented by their first day)."""

import re
from datetime import date

from django.utils import timezone

MONTH_RE = re.compile(r"^(\d{4})-(\d{2})(?:-\d{2})?$")


def parse_month(value: str) -> date:
    """'2026-12' or '2026-12-15' -> date(2026, 12, 1). Raises ValueError on bad input."""
    match = MONTH_RE.match((value or "").strip())
    if not match:
        raise ValueError("Use the format YYYY-MM.")
    year, month = int(match.group(1)), int(match.group(2))
    if not 1 <= month <= 12:
        raise ValueError("Month must be between 01 and 12.")
    return date(year, month, 1)


def current_month() -> date:
    return timezone.localdate().replace(day=1)


def add_months(month: date, n: int) -> date:
    index = month.year * 12 + (month.month - 1) + n
    return date(index // 12, index % 12 + 1, 1)


def month_range(month: date) -> tuple[date, date]:
    """[start, end) of a month."""
    return month, add_months(month, 1)


def format_month(month: date) -> str:
    return f"{month:%Y-%m}"
