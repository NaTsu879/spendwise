import pytest
from django.core.management import call_command

from apps.accounts.models import User
from apps.finance.models import Budget, Transaction
from apps.finance.months import current_month

pytestmark = pytest.mark.django_db


class TestHealthAndErrors:
    def test_health_is_public(self, api_client):
        res = api_client.get("/api/health/")
        assert (res.status_code, res.data) == (200, {"status": "ok"})

    def test_unknown_url_is_json_404(self, api_client):
        res = api_client.get("/api/nope/")
        assert res.status_code == 404
        assert res.json() == {"error": "not_found", "detail": "Not found."}

    @pytest.mark.parametrize("url", ["/api/docs/", "/api/redoc/", "/api/schema/"])
    def test_docs(self, api_client, url):
        assert api_client.get(url).status_code == 200


class TestSeedDemo:
    def test_creates_demo_data_once(self, capsys):
        call_command("seed_demo")
        user = User.objects.get(email="demo@spendwise.dev")
        assert user.check_password("Demo@1234")
        count = Transaction.objects.filter(user=user).count()
        assert 300 <= count <= 520  # "about 400"
        assert Transaction.objects.filter(user=user, date__gte=current_month()).exists()
        assert Budget.objects.filter(user=user, month=current_month()).count() == 6

        call_command("seed_demo")
        assert Transaction.objects.filter(user=user).count() == count
        assert "already exists" in capsys.readouterr().out

    def test_some_budgets_go_over(self):
        from apps.finance.months import add_months
        from apps.finance.services import monthly_summary

        call_command("seed_demo")
        user = User.objects.get(email="demo@spendwise.dev")
        last_month = monthly_summary(user, add_months(current_month(), -1))
        assert any(b["percent"] > 100 for b in last_month["budgets"])

    def test_reset(self):
        call_command("seed_demo")
        first = User.objects.get(email="demo@spendwise.dev").pk
        call_command("seed_demo", reset=True)
        assert User.objects.get(email="demo@spendwise.dev").pk != first
