from datetime import date
from decimal import Decimal

import factory
import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.finance.models import Budget, Category, EntryType, Transaction

PASSWORD = "Str0ng-Passw0rd!"


class UserFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = User

    email = factory.Sequence(lambda n: f"user{n}@example.com")
    name = factory.Sequence(lambda n: f"User {n}")
    password = factory.django.Password(PASSWORD)


class CategoryFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Category

    user = factory.SubFactory(UserFactory)
    name = factory.Sequence(lambda n: f"Category {n}")
    type = EntryType.EXPENSE
    color = "#f97316"
    icon = "🍔"


class TransactionFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Transaction

    category = factory.SubFactory(CategoryFactory)
    user = factory.LazyAttribute(lambda o: o.category.user)
    type = factory.LazyAttribute(lambda o: o.category.type)
    amount = Decimal("100.00")
    date = date(2026, 12, 5)
    note = ""


class BudgetFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Budget

    category = factory.SubFactory(CategoryFactory)
    user = factory.LazyAttribute(lambda o: o.category.user)
    month = date(2026, 12, 1)
    amount = Decimal("1000.00")


@pytest.fixture(autouse=True)
def _clear_cache():
    """Throttle counters live in the cache; start every test clean."""
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return UserFactory(name="Alice")


@pytest.fixture
def other_user(db):
    return UserFactory(name="Mallory")


@pytest.fixture
def client_for():
    def make(u):
        client = APIClient()
        client.force_authenticate(user=u)
        return client

    return make


@pytest.fixture
def client(client_for, user):
    """An API client logged in as `user`."""
    return client_for(user)


@pytest.fixture
def food(user):
    return CategoryFactory(user=user, name="Food", type=EntryType.EXPENSE)


@pytest.fixture
def salary(user):
    return CategoryFactory(user=user, name="Salary", type=EntryType.INCOME, icon="💼")
