from datetime import date

import pytest

from apps.finance.months import add_months, parse_month
from conftest import BudgetFactory, CategoryFactory, TransactionFactory

pytestmark = pytest.mark.django_db


class TestSummary:
    def test_matches_the_readme_example(self, client, food, salary, user):
        rent = CategoryFactory(user=user, name="Rent", color="#6366f1")
        TransactionFactory(category=salary, amount="85000", date=date(2026, 12, 1))
        TransactionFactory(category=rent, amount="22000", date=date(2026, 12, 1))
        TransactionFactory(category=food, amount="11250", date=date(2026, 12, 15))
        TransactionFactory(category=food, amount="19090.50", date=date(2026, 11, 30))  # other month
        other = CategoryFactory(user=user, name="Other")
        TransactionFactory(category=other, amount="19090.50", date=date(2026, 12, 31))
        BudgetFactory(category=food, amount="12000")

        res = client.get("/api/summary/", {"month": "2026-12"})
        assert res.status_code == 200
        data = res.data
        assert data["month"] == "2026-12"
        assert (data["income"], data["expenses"], data["balance"]) == ("85000.00", "52340.50", "32659.50")
        assert data["savings_rate"] == 38.4
        assert data["transaction_count"] == 4
        assert [(c["category"], c["total"]) for c in data["by_category"]] == [
            ("Rent", "22000.00"),
            ("Other", "19090.50"),
            ("Food", "11250.00"),
        ]
        assert data["by_category"][0]["color"] == "#6366f1"
        assert [(b["category"], b["limit"], b["spent"], b["percent"]) for b in data["budgets"]] == [
            ("Food", "12000.00", "11250.00", 93.8)
        ]

    def test_decimal_totals_are_exact(self, client, food):
        for amount in ("0.10", "0.20"):
            TransactionFactory(category=food, amount=amount, date=date(2026, 12, 1))
        assert client.get("/api/summary/", {"month": "2026-12"}).data["expenses"] == "0.30"

    def test_empty_month(self, client):
        data = client.get("/api/summary/", {"month": "2020-01"}).data
        assert (data["income"], data["expenses"], data["balance"]) == ("0.00", "0.00", "0.00")
        assert data["savings_rate"] is None
        assert data["by_category"] == [] and data["budgets"] == []

    def test_negative_balance(self, client, food, salary):
        TransactionFactory(category=salary, amount="1000", date=date(2026, 12, 1))
        TransactionFactory(category=food, amount="1500", date=date(2026, 12, 1))
        data = client.get("/api/summary/", {"month": "2026-12"}).data
        assert (data["balance"], data["savings_rate"]) == ("-500.00", -50.0)

    def test_budgets_sorted_by_most_used(self, client, food, user):
        transport = CategoryFactory(user=user, name="Transport")
        BudgetFactory(category=food, amount="100")
        BudgetFactory(category=transport, amount="100")
        TransactionFactory(category=transport, amount="90", date=date(2026, 12, 1))
        data = client.get("/api/summary/", {"month": "2026-12"}).data
        assert [b["category"] for b in data["budgets"]] == ["Transport", "Food"]

    def test_bad_month(self, client):
        assert client.get("/api/summary/", {"month": "december"}).status_code == 400

    def test_defaults_to_current_month(self, client):
        from apps.finance.months import current_month

        assert client.get("/api/summary/").data["month"] == f"{current_month():%Y-%m}"


class TestTrend:
    def test_six_months_with_gaps_filled(self, client, food, salary):
        TransactionFactory(category=salary, amount="85000", date=date(2026, 12, 1))
        TransactionFactory(category=food, amount="100.25", date=date(2026, 12, 9))
        TransactionFactory(category=food, amount="50", date=date(2026, 9, 30))
        TransactionFactory(category=food, amount="999", date=date(2026, 6, 30))  # before the window

        res = client.get("/api/summary/trend/", {"months": 6, "end": "2026-12"})
        assert res.status_code == 200
        assert [m["month"] for m in res.data] == [
            "2026-07",
            "2026-08",
            "2026-09",
            "2026-10",
            "2026-11",
            "2026-12",
        ]
        assert res.data[2] == {"month": "2026-09", "income": "0.00", "expenses": "50.00", "balance": "-50.00"}
        assert res.data[5] == {
            "month": "2026-12",
            "income": "85000.00",
            "expenses": "100.25",
            "balance": "84899.75",
        }

    @pytest.mark.parametrize("months", ["0", "25", "six"])
    def test_months_validation(self, client, months):
        assert client.get("/api/summary/trend/", {"months": months}).status_code == 400

    def test_default_is_six_months_ending_now(self, client):
        assert len(client.get("/api/summary/trend/").data) == 6


class TestMonthHelpers:
    def test_add_months_across_years(self):
        assert add_months(date(2026, 12, 1), 1) == date(2027, 1, 1)
        assert add_months(date(2026, 1, 1), -1) == date(2025, 12, 1)

    def test_parse_month(self):
        assert parse_month("2026-02-28") == date(2026, 2, 1)
        with pytest.raises(ValueError):
            parse_month(None)
