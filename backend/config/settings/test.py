"""Settings for pytest. Runs against PostgreSQL (DATABASE_URL, or the local default from base.py)."""

from .base import *  # noqa: F401,F403
from .base import MIDDLEWARE

SECRET_KEY = "test-secret-key-that-is-long-enough-for-hs256-signing"
DEBUG = False
ALLOWED_HOSTS = ["testserver", "localhost"]
REFRESH_COOKIE = {**REFRESH_COOKIE, "secure": False}  # noqa: F405
MIDDLEWARE = [m for m in MIDDLEWARE if "whitenoise" not in m]
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
