from datetime import date

import pytest

from apps.finance.models import Budget
from conftest import BudgetFactory, CategoryFactory, TransactionFactory

pytestmark = pytest.mark.django_db

URL = "/api/budgets/"


class TestBudgets:
    def test_create_stores_first_day_of_month(self, client, food):
        res = client.post(URL, {"category_id": food.pk, "month": "2026-12", "amount": "12000"})
        assert res.status_code == 201
        assert res.data["month"] == "2026-12"
        assert res.data["amount"] == "12000.00"
        assert res.data["spent"] == "0.00"
        assert res.data["percent"] == 0.0
        assert Budget.objects.get(pk=res.data["id"]).month == date(2026, 12, 1)

    def test_full_date_is_normalised(self, client, food):
        res = client.post(URL, {"category_id": food.pk, "month": "2026-12-25", "amount": "1"})
        assert Budget.objects.get(pk=res.data["id"]).month == date(2026, 12, 1)

    @pytest.mark.parametrize("month", ["2026-00", "2026/12", ""])
    def test_bad_month(self, client, food, month):
        res = client.post(URL, {"category_id": food.pk, "month": month, "amount": "1"})
        assert res.status_code == 400
        assert "month" in res.data["detail"]

    def test_one_budget_per_category_per_month(self, client, food):
        BudgetFactory(category=food)
        res = client.post(URL, {"category_id": food.pk, "month": "2026-12", "amount": "5"})
        assert res.status_code == 400
        assert res.data["detail"] == {"category_id": ["There's already a Food budget for 2026-12."]}
        # A different month is fine.
        assert (
            client.post(URL, {"category_id": food.pk, "month": "2027-01", "amount": "5"}).status_code == 201
        )

    def test_income_categories_cannot_have_budgets(self, client, salary):
        res = client.post(URL, {"category_id": salary.pk, "month": "2026-12", "amount": "5"})
        assert res.status_code == 400

    def test_list_shows_spent_and_percent_for_the_month(self, client, food, user):
        transport = CategoryFactory(user=user, name="Transport")
        BudgetFactory(category=food, amount="12000")
        BudgetFactory(category=transport, amount="1000")
        BudgetFactory(category=food, month=date(2026, 11, 1))
        TransactionFactory(category=food, amount="11250", date=date(2026, 12, 2))
        TransactionFactory(category=food, amount="999", date=date(2026, 11, 30))  # other month
        TransactionFactory(category=transport, amount="1500", date=date(2026, 12, 31))

        data = client.get(URL, {"month": "2026-12"}).data
        rows = {b["category"]["name"]: (b["spent"], b["percent"]) for b in data}
        assert rows == {"Food": ("11250.00", 93.8), "Transport": ("1500.00", 150.0)}

    def test_list_defaults_to_current_month(self, client, food):
        from apps.finance.months import current_month

        BudgetFactory(category=food, month=current_month())
        BudgetFactory(category=food, month=date(2020, 1, 1))
        assert len(client.get(URL).data) == 1

    def test_update_and_delete(self, client, food):
        budget = BudgetFactory(category=food)
        TransactionFactory(category=food, amount="500", date=date(2026, 12, 9))
        res = client.patch(f"{URL}{budget.pk}/", {"amount": "2000"})
        assert res.status_code == 200
        assert (res.data["amount"], res.data["spent"], res.data["percent"]) == ("2000.00", "500.00", 25.0)
        assert client.get(f"{URL}{budget.pk}/").data["percent"] == 25.0
        assert client.delete(f"{URL}{budget.pk}/").status_code == 204

    def test_moving_to_an_occupied_month_is_rejected(self, client, food):
        BudgetFactory(category=food, month=date(2026, 11, 1))
        december = BudgetFactory(category=food)
        assert client.patch(f"{URL}{december.pk}/", {"month": "2026-11"}).status_code == 400


class TestCopyPrevious:
    def test_copies_last_months_budgets_and_skips_existing(self, client, food, user):
        transport = CategoryFactory(user=user, name="Transport")
        BudgetFactory(category=food, month=date(2026, 11, 1), amount="12000")
        BudgetFactory(category=transport, month=date(2026, 11, 1), amount="3000")
        BudgetFactory(category=transport, month=date(2026, 12, 1), amount="4000")  # already set

        res = client.post(f"{URL}copy-previous/", {"month": "2026-12"})
        assert res.status_code == 201
        assert [(b["category"]["name"], b["amount"], b["month"]) for b in res.data] == [
            ("Food", "12000.00", "2026-12")
        ]
        assert Budget.objects.get(category=transport, month=date(2026, 12, 1)).amount == 4000

        again = client.post(f"{URL}copy-previous/", {"month": "2026-12"})
        assert (again.status_code, again.data) == (200, [])

    def test_crosses_year_boundary(self, client, food):
        BudgetFactory(category=food, month=date(2026, 12, 1))
        res = client.post(f"{URL}copy-previous/", {"month": "2027-01"})
        assert res.data[0]["month"] == "2027-01"

    def test_defaults_to_current_month(self, client, food):
        from apps.finance.months import add_months, current_month

        BudgetFactory(category=food, month=add_months(current_month(), -1))
        res = client.post(f"{URL}copy-previous/", {})
        assert res.data[0]["month"] == f"{current_month():%Y-%m}"
        assert str(Budget.objects.first()).startswith("🍔 Food")
