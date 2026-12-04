from datetime import date
from decimal import Decimal

import pytest

from apps.finance.models import Transaction
from conftest import CategoryFactory, TransactionFactory

pytestmark = pytest.mark.django_db

URL = "/api/transactions/"


def detail(txn):
    return f"{URL}{txn.pk}/"


class TestCreateAndEdit:
    def test_type_defaults_to_the_categorys_type(self, client, food, user):
        res = client.post(
            URL, {"category_id": food.pk, "amount": "250.50", "date": "2026-12-03", "note": "Lunch"}
        )
        assert res.status_code == 201
        assert res.data["type"] == "expense"
        assert res.data["amount"] == "250.50"
        assert res.data["category"] == {
            "id": food.pk,
            "name": "Food",
            "type": "expense",
            "color": food.color,
            "icon": food.icon,
        }
        assert Transaction.objects.get(pk=res.data["id"]).user == user

    def test_type_must_match_category(self, client, food):
        res = client.post(
            URL, {"category_id": food.pk, "type": "income", "amount": "1", "date": "2026-12-03"}
        )
        assert res.status_code == 400
        assert "category_id" in res.data["detail"]

    @pytest.mark.parametrize("amount", ["0", "-5", "0.001", "abc", "12345678901.00"])
    def test_amount_must_be_positive_money(self, client, food, amount):
        res = client.post(URL, {"category_id": food.pk, "amount": amount, "date": "2026-12-03"})
        assert res.status_code == 400
        assert "amount" in res.data["detail"]

    def test_required_fields(self, client):
        res = client.post(URL, {})
        assert set(res.data["detail"]) == {"category_id", "amount", "date"}

    def test_amount_is_stored_exactly(self, client, food):
        res = client.post(URL, {"category_id": food.pk, "amount": "0.10", "date": "2026-12-03"})
        assert Transaction.objects.get(pk=res.data["id"]).amount == Decimal("0.10")

    def test_edit_amount_and_note(self, client, food):
        txn = TransactionFactory(category=food)
        res = client.patch(detail(txn), {"amount": "99.99", "note": "Edited"})
        assert res.status_code == 200
        assert (res.data["amount"], res.data["note"]) == ("99.99", "Edited")

    def test_switching_category_switches_type(self, client, food, salary):
        txn = TransactionFactory(category=food)
        assert client.patch(detail(txn), {"category_id": salary.pk}).data["type"] == "income"

    def test_cannot_change_only_the_type(self, client, food):
        txn = TransactionFactory(category=food)
        assert client.patch(detail(txn), {"type": "income"}).status_code == 400

    def test_delete(self, client, food):
        txn = TransactionFactory(category=food)
        assert client.delete(detail(txn)).status_code == 204
        assert not Transaction.objects.filter(pk=txn.pk).exists()


class TestListing:
    @pytest.fixture
    def data(self, food, salary, user):
        transport = CategoryFactory(user=user, name="Transport")
        return {
            "lunch": TransactionFactory(
                category=food, date=date(2026, 12, 3), amount="300", note="Lunch at office"
            ),
            "rickshaw": TransactionFactory(
                category=transport, date=date(2026, 12, 1), amount="60", note="Rickshaw"
            ),
            "salary": TransactionFactory(
                category=salary, date=date(2026, 12, 1), amount="85000", note="Salary"
            ),
            "old": TransactionFactory(category=food, date=date(2026, 11, 28), amount="500", note="Dinner"),
        }

    def ids(self, res):
        assert res.status_code == 200, res.data
        return [t["id"] for t in res.data["results"]]

    def test_newest_first(self, client, data):
        ids = self.ids(client.get(URL))
        assert ids[0] == data["lunch"].pk and ids[-1] == data["old"].pk

    def test_filter_by_month(self, client, data):
        assert data["old"].pk not in self.ids(client.get(URL, {"month": "2026-12"}))
        assert self.ids(client.get(URL, {"month": "2026-11"})) == [data["old"].pk]

    @pytest.mark.parametrize("month", ["2026-13", "12-2026", "nope"])
    def test_bad_month(self, client, data, month):
        res = client.get(URL, {"month": month})
        assert res.status_code == 400
        assert "month" in res.data["detail"]

    def test_filter_by_category_and_type(self, client, data, food):
        assert set(self.ids(client.get(URL, {"category": food.pk}))) == {data["lunch"].pk, data["old"].pk}
        assert self.ids(client.get(URL, {"type": "income"})) == [data["salary"].pk]

    def test_search_notes_and_category_names(self, client, data):
        assert self.ids(client.get(URL, {"search": "office"})) == [data["lunch"].pk]
        assert self.ids(client.get(URL, {"search": "transport"})) == [data["rickshaw"].pk]

    def test_date_range_with_short_names(self, client, data):
        ids = self.ids(client.get(URL, {"from": "2026-11-30", "to": "2026-12-01"}))
        assert set(ids) == {data["rickshaw"].pk, data["salary"].pk}

    def test_order_by_amount(self, client, data):
        assert self.ids(client.get(URL, {"ordering": "-amount"}))[0] == data["salary"].pk

    def test_pagination(self, client, food):
        TransactionFactory.create_batch(25, category=food)
        page = client.get(URL).data
        assert (page["count"], len(page["results"])) == (25, 20)
        assert len(client.get(URL, {"page": 2}).data["results"]) == 5
        assert len(client.get(URL, {"page_size": 5}).data["results"]) == 5

    def test_list_query_count_is_constant(self, client, food, django_assert_num_queries):
        TransactionFactory.create_batch(15, category=food)
        with django_assert_num_queries(2):  # count + page with categories joined
            client.get(URL)


class TestExport:
    def test_csv_for_a_date_range(self, client, food, salary):
        TransactionFactory(category=food, date=date(2026, 12, 3), amount="250.50", note='Lunch, "big"')
        TransactionFactory(category=salary, date=date(2026, 12, 1), amount="85000")
        TransactionFactory(category=food, date=date(2026, 10, 1), note="too old")

        res = client.get(f"{URL}export/", {"from": "2026-11-01", "to": "2026-12-31"})
        assert res.status_code == 200
        assert res["Content-Type"].startswith("text/csv")
        assert 'filename="spendwise-2026-11-01-to-2026-12-31.csv"' in res["Content-Disposition"]
        lines = res.content.decode("utf-8-sig").strip().splitlines()
        assert lines == [
            "Date,Type,Category,Amount (BDT),Note",
            "2026-12-01,income,Salary,85000.00,",
            '2026-12-03,expense,Food,250.50,"Lunch, ""big"""',
        ]

    def test_reversed_range(self, client):
        res = client.get(f"{URL}export/", {"from": "2026-12-31", "to": "2026-12-01"})
        assert res.status_code == 400

    def test_all_time_by_default(self, client, food):
        TransactionFactory(category=food)
        res = client.get(f"{URL}export/")
        assert "spendwise-start-to-today.csv" in res["Content-Disposition"]
        assert len(res.content.decode("utf-8-sig").strip().splitlines()) == 2

    def test_requires_login(self, api_client):
        assert api_client.get(f"{URL}export/").status_code == 401
