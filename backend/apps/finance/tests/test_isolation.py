"""Every user sees only their own data: other users' rows behave as if they don't exist."""

from datetime import date

import pytest

from conftest import BudgetFactory, CategoryFactory, TransactionFactory

pytestmark = pytest.mark.django_db


@pytest.fixture
def theirs(other_user):
    category = CategoryFactory(user=other_user, name="Secret")
    return {
        "category": category,
        "transaction": TransactionFactory(category=category, note="private"),
        "budget": BudgetFactory(category=category),
    }


class TestDataIsolation:
    def test_lists_only_show_my_rows(self, client, food, theirs):
        TransactionFactory(category=food)
        BudgetFactory(category=food)
        assert [c["name"] for c in client.get("/api/categories/").data] == ["Food"]
        assert client.get("/api/transactions/").data["count"] == 1
        assert len(client.get("/api/budgets/", {"month": "2026-12"}).data) == 1

    @pytest.mark.parametrize(
        "kind,url",
        [
            ("category", "/api/categories/{}/"),
            ("transaction", "/api/transactions/{}/"),
            ("budget", "/api/budgets/{}/"),
        ],
    )
    def test_other_users_rows_are_404(self, client, theirs, kind, url):
        target = url.format(theirs[kind].pk)
        for method in ("get", "patch", "delete"):
            res = getattr(client, method)(target)
            assert res.status_code == 404, (kind, method)
        theirs[kind].refresh_from_db()  # still there

    def test_cannot_use_another_users_category(self, client, theirs):
        res = client.post(
            "/api/transactions/",
            {"category_id": theirs["category"].pk, "amount": "10.00", "date": "2026-12-01"},
        )
        assert res.status_code == 400
        assert "category_id" in res.data["detail"]

        res = client.post(
            "/api/budgets/", {"category_id": theirs["category"].pk, "month": "2026-12", "amount": "10"}
        )
        assert res.status_code == 400

    def test_summary_and_export_ignore_other_users(self, client, food, theirs):
        TransactionFactory(category=food, amount="40.00", date=date(2026, 12, 2))
        summary = client.get("/api/summary/", {"month": "2026-12"}).data
        assert summary["expenses"] == "40.00"
        assert [b["category"] for b in summary["budgets"]] == []
        trend = client.get("/api/summary/trend/", {"months": 1, "end": "2026-12"}).data
        assert trend[0]["expenses"] == "40.00"
        csv = client.get("/api/transactions/export/").content.decode()
        assert "private" not in csv

    def test_copy_previous_only_copies_my_budgets(self, client, food, other_user):
        BudgetFactory(category=food, month=date(2026, 11, 1))
        BudgetFactory(category=CategoryFactory(user=other_user), month=date(2026, 11, 1))
        res = client.post("/api/budgets/copy-previous/", {"month": "2026-12"})
        assert len(res.data) == 1
