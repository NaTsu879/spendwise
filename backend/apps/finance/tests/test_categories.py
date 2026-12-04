import pytest

from apps.finance.models import Category
from conftest import CategoryFactory, TransactionFactory

pytestmark = pytest.mark.django_db

URL = "/api/categories/"


class TestCategories:
    def test_create(self, client, user):
        res = client.post(URL, {"name": " Pets ", "type": "expense", "color": "#123abc", "icon": "🐶"})
        assert res.status_code == 201
        assert res.data == {
            "id": res.data["id"],
            "name": "Pets",
            "type": "expense",
            "color": "#123abc",
            "icon": "🐶",
            "transaction_count": 0,
        }
        assert Category.objects.get(pk=res.data["id"]).user == user

    def test_name_is_unique_per_user_case_insensitive(self, client, food, other_user):
        assert client.post(URL, {"name": "FOOD", "type": "expense"}).status_code == 400
        CategoryFactory(user=other_user, name="Travel")
        assert client.post(URL, {"name": "Travel", "type": "expense"}).status_code == 201

    def test_rename_to_own_name_is_fine(self, client, food):
        assert client.patch(f"{URL}{food.pk}/", {"name": "Food", "color": "#000000"}).status_code == 200

    @pytest.mark.parametrize("payload", [{"type": "loan"}, {"color": "orange"}, {"name": ""}])
    def test_validation(self, client, payload):
        res = client.post(URL, {"name": "X", "type": "expense", **payload})
        assert res.status_code == 400
        assert set(payload) <= set(res.data["detail"])

    def test_filter_by_type_and_transaction_count(self, client, food, salary):
        TransactionFactory.create_batch(3, category=food)
        data = client.get(URL, {"type": "expense"}).data
        assert [(c["name"], c["transaction_count"]) for c in data] == [("Food", 3)]

    def test_delete_unused(self, client, food):
        assert client.delete(f"{URL}{food.pk}/").status_code == 204
        assert not Category.objects.filter(pk=food.pk).exists()

    def test_cannot_delete_category_in_use(self, client, food):
        TransactionFactory.create_batch(2, category=food)
        res = client.delete(f"{URL}{food.pk}/")
        assert res.status_code == 409
        assert res.data["error"] == "category_in_use"
        assert "used by 2 transactions" in res.data["detail"]
        assert Category.objects.filter(pk=food.pk).exists()

    def test_singular_message(self, client, food):
        TransactionFactory(category=food)
        assert "used by 1 transaction." in client.delete(f"{URL}{food.pk}/").data["detail"]

    def test_type_cannot_change_once_used(self, client, food):
        TransactionFactory(category=food)
        res = client.patch(f"{URL}{food.pk}/", {"type": "income"})
        assert res.status_code == 400
        assert "type" in res.data["detail"]

    def test_type_can_change_when_unused(self, client, food):
        assert client.patch(f"{URL}{food.pk}/", {"type": "income"}).data["type"] == "income"
        assert str(food) == "🍔 Food"
