from datetime import timedelta

import pytest
from rest_framework_simplejwt.tokens import AccessToken

from apps.accounts.models import User
from apps.finance.models import Category
from apps.finance.services import DEFAULT_CATEGORIES
from conftest import PASSWORD, TransactionFactory, UserFactory

pytestmark = pytest.mark.django_db

REGISTER = "/api/auth/register/"
LOGIN = "/api/auth/login/"
REFRESH = "/api/auth/refresh/"
LOGOUT = "/api/auth/logout/"
ME = "/api/auth/me/"
CHANGE_PASSWORD = "/api/auth/change-password/"
COOKIE = "refresh_token"


def login(client, email, password=PASSWORD):
    return client.post(LOGIN, {"email": email, "password": password})


class TestRegister:
    def test_creates_account_default_categories_and_session(self, api_client):
        res = api_client.post(REGISTER, {"email": "New@Example.com", "name": "Nadia", "password": PASSWORD})
        assert res.status_code == 201
        assert res.data["user"]["email"] == "new@example.com"
        assert "access" in res.data and "refresh" not in res.data

        cookie = res.cookies[COOKIE]
        assert cookie.value and cookie["httponly"] and cookie["samesite"] == "Lax"

        user = User.objects.get(email="new@example.com")
        names = set(Category.objects.filter(user=user).values_list("name", flat=True))
        assert names == {name for name, *_ in DEFAULT_CATEGORIES}

    def test_duplicate_email(self, api_client):
        UserFactory(email="taken@example.com")
        res = api_client.post(REGISTER, {"email": "TAKEN@example.com", "name": "X", "password": PASSWORD})
        assert res.status_code == 400
        assert res.data["error"] == "validation_error"
        assert "email" in res.data["detail"]

    def test_weak_password(self, api_client):
        res = api_client.post(REGISTER, {"email": "a@example.com", "name": "A", "password": "12345678"})
        assert res.status_code == 400
        assert "password" in res.data["detail"]


class TestLogin:
    def test_returns_access_token_and_sets_refresh_cookie(self, api_client, user):
        res = login(api_client, user.email.upper())
        assert res.status_code == 200
        assert res.data["user"]["id"] == user.id
        assert "refresh" not in res.data
        assert res.cookies[COOKIE]["httponly"]
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        assert api_client.get(ME).data["email"] == user.email

    def test_wrong_password(self, api_client, user):
        res = login(api_client, user.email, "nope")
        assert res.status_code == 401
        assert res.data == {"error": "authentication_failed", "detail": "Incorrect email or password."}
        assert COOKIE not in res.cookies

    def test_missing_fields(self, api_client):
        assert api_client.post(LOGIN, {}).status_code == 400


class TestRefresh:
    def test_refresh_uses_cookie_and_rotates_it(self, api_client, user):
        old = login(api_client, user.email).cookies[COOKIE].value
        res = api_client.post(REFRESH)
        assert res.status_code == 200
        assert "access" in res.data
        new = res.cookies[COOKIE].value
        assert new and new != old

        # The old cookie was blacklisted on rotation.
        api_client.cookies[COOKIE] = old
        reused = api_client.post(REFRESH)
        assert reused.status_code == 401
        assert reused.data["error"] == "token_not_valid"
        assert reused.cookies[COOKIE].value == ""  # cleared

    def test_without_cookie(self, api_client):
        res = api_client.post(REFRESH)
        assert res.status_code == 401
        assert res.data["error"] == "not_authenticated"

    def test_garbage_cookie(self, api_client):
        api_client.cookies[COOKIE] = "garbage"
        assert api_client.post(REFRESH).status_code == 401

    def test_inactive_user_cannot_refresh(self, api_client, user):
        login(api_client, user.email)
        user.is_active = False
        user.save()
        assert api_client.post(REFRESH).status_code == 401


class TestLogoutAndMe:
    def test_logout_revokes_and_clears_cookie(self, api_client, user):
        token = login(api_client, user.email).cookies[COOKIE].value
        res = api_client.post(LOGOUT)
        assert res.status_code == 204
        assert res.cookies[COOKIE].value == ""
        api_client.cookies[COOKIE] = token
        assert api_client.post(REFRESH).status_code == 401

    def test_logout_without_cookie_still_succeeds(self, api_client):
        assert api_client.post(LOGOUT).status_code == 204

    def test_me_requires_token(self, api_client):
        res = api_client.get(ME)
        assert res.status_code == 401
        assert res.data["error"] == "not_authenticated"

    def test_expired_access_token(self, api_client, user):
        token = AccessToken.for_user(user)
        token.set_exp(lifetime=-timedelta(seconds=1))
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        res = api_client.get(ME)
        assert res.status_code == 401
        assert res.data["error"] == "token_not_valid"

    def test_update_name_but_not_email(self, client, user):
        res = client.patch(ME, {"name": "Alice R.", "email": "x@example.com"})
        assert res.status_code == 200
        user.refresh_from_db()
        assert (user.name, user.email) == ("Alice R.", user.email)


class TestChangePassword:
    def test_change_password_keeps_this_device_and_revokes_others(self, api_client, user):
        other_device = login(api_client, user.email).cookies[COOKIE].value
        access = login(api_client, user.email).data["access"]
        api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        res = api_client.post(CHANGE_PASSWORD, {"old_password": PASSWORD, "new_password": "Br4nd-New-Pass!"})
        assert res.status_code == 200
        assert "access" in res.data and res.cookies[COOKIE].value

        api_client.credentials()
        api_client.cookies[COOKIE] = other_device
        assert api_client.post(REFRESH).status_code == 401
        assert login(api_client, user.email, "Br4nd-New-Pass!").status_code == 200

    def test_wrong_old_password(self, client):
        res = client.post(CHANGE_PASSWORD, {"old_password": "wrong", "new_password": "Br4nd-New-Pass!"})
        assert res.status_code == 400
        assert "old_password" in res.data["detail"]

    def test_weak_new_password(self, client):
        res = client.post(CHANGE_PASSWORD, {"old_password": PASSWORD, "new_password": "password"})
        assert res.status_code == 400
        assert "new_password" in res.data["detail"]


class TestUserModel:
    def test_deleting_a_user_removes_their_data(self, user):
        TransactionFactory(category__user=user)
        user.delete()  # must not be blocked by the category RESTRICT rule
        assert not Category.objects.exists()

    def test_manager(self):
        with pytest.raises(ValueError):
            User.objects.create_user(email="", password="x")
        admin = User.objects.create_superuser(email="Admin@Example.com", password="x", name="Admin")
        assert admin.is_superuser and str(admin) == "Admin <admin@example.com>"
