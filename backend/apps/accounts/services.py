from django.conf import settings
from django.db import transaction
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken

from apps.finance.services import create_default_categories

from .models import User


@transaction.atomic
def register_user(*, email: str, name: str, password: str) -> User:
    """Create the account together with its starter categories."""
    user = User.objects.create_user(email=email, name=name, password=password)
    create_default_categories(user)
    return user


def issue_tokens(user: User) -> tuple[str, str]:
    """Return (access, refresh)."""
    refresh = RefreshToken.for_user(user)
    return str(refresh.access_token), str(refresh)


def set_refresh_cookie(response, refresh: str) -> None:
    cookie = settings.REFRESH_COOKIE
    response.set_cookie(
        cookie["key"],
        refresh,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        path=cookie["path"],
        httponly=cookie["httponly"],
        samesite=cookie["samesite"],
        secure=cookie["secure"],
    )


def clear_refresh_cookie(response) -> None:
    cookie = settings.REFRESH_COOKIE
    response.delete_cookie(cookie["key"], path=cookie["path"], samesite=cookie["samesite"])


def blacklist_quietly(refresh: str | None) -> None:
    """Logging out should always succeed, even with a missing or already-invalid token."""
    if not refresh:
        return
    try:
        RefreshToken(refresh).blacklist()
    except TokenError:
        pass


def change_password(user: User, new_password: str) -> None:
    """Set a new password and revoke every refresh token, signing the user out on other devices."""
    user.set_password(new_password)
    user.save(update_fields=["password"])
    for outstanding in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=outstanding)
