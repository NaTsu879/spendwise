"""Create a demo user with six months of realistic transactions and budgets.

    python manage.py seed_demo           # does nothing if the demo data already exists
    python manage.py seed_demo --reset   # wipe the demo user and recreate everything

Dates are calculated from today, so the dashboard always shows a current month with data.
"""

import random
from datetime import date, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User
from apps.accounts.services import register_user
from apps.finance.models import Budget, Category, Transaction
from apps.finance.months import add_months

DEMO_EMAIL = "demo@spendwise.dev"
DEMO_PASSWORD = "Demo@1234"
DEMO_NAME = "Demo User"
MONTHS = 6

BUDGETS = {
    "Food": 17500,
    "Transport": 4000,
    "Bills": 5500,
    "Shopping": 5000,
    "Entertainment": 2500,
    "Health": 2000,
}

FOOD = [
    "Lunch",
    "Lunch at office canteen",
    "Tea & snacks",
    "Dinner with friends",
    "Foodpanda order",
    "Breakfast",
]
GROCERIES = ["Groceries – Shwapno", "Groceries – Meena Bazar", "Kacha bazar (vegetables & fish)"]
RIDES = [("Rickshaw", 40, 120), ("CNG", 150, 350), ("Pathao ride", 90, 250), ("Bus", 30, 60)]
SHOPPING = ["Clothes – Aarong", "Daraz order", "Shoes", "Kitchen items", "Gift for a friend"]
HEALTH = ["Pharmacy", "Doctor visit", "Lab test"]
FUN = ["Movie – Star Cineplex", "Bowling with friends", "Concert ticket", "Board game café"]


class Command(BaseCommand):
    help = "Create the demo user (demo@spendwise.dev / Demo@1234) with 6 months of data."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete the demo user and recreate it.")
        parser.add_argument("--seed", type=int, default=7, help="Random seed (default 7).")

    def handle(self, *args, reset=False, seed=7, **options):
        existing = User.objects.filter(email=DEMO_EMAIL)
        if existing.exists():
            if not reset:
                self.stdout.write("Demo data already exists; nothing to do. Use --reset to recreate it.")
                return
            existing.delete()
            self.stdout.write(self.style.WARNING("Removed the existing demo user and their data."))

        with transaction.atomic():
            user = register_user(email=DEMO_EMAIL, name=DEMO_NAME, password=DEMO_PASSWORD)
            txn_count, budget_count = self._fill(user, random.Random(seed), timezone.localdate())

        self.stdout.write(
            self.style.SUCCESS(
                f"Demo data created: {txn_count} transactions and {budget_count} budgets over {MONTHS} months. "
                f"Log in as {DEMO_EMAIL} / {DEMO_PASSWORD}."
            )
        )

    def _fill(self, user, rng: random.Random, today: date) -> tuple[int, int]:
        cats = {c.name: c for c in Category.objects.filter(user=user)}
        rows: list[Transaction] = []

        def add(day: date, category: str, amount, note: str):
            if day > today:
                return
            cat = cats[category]
            amount = Decimal(str(amount)).quantize(Decimal("1"))
            rows.append(
                Transaction(user=user, category=cat, type=cat.type, amount=amount, date=day, note=note)
            )

        def money(low: int, high: int, step: int = 10) -> int:
            return rng.randrange(low, high + 1, step)

        this_month = today.replace(day=1)
        budgets = []
        for offset in range(MONTHS - 1, -1, -1):
            month = add_months(this_month, -offset)
            days = (add_months(month, 1) - month).days

            # Income
            add(month, "Salary", 85000, "Monthly salary")
            add(
                month + timedelta(days=rng.randint(9, 24)),
                "Freelance",
                money(8000, 25000, 500),
                "Freelance project",
            )
            if rng.random() < 0.2:
                add(
                    month + timedelta(days=rng.randint(0, days - 1)),
                    "Gift",
                    money(2000, 5000, 500),
                    "Eid salami",
                )

            # Fixed monthly costs
            add(month, "Rent", 22000, "House rent")
            add(month + timedelta(days=4), "Bills", money(1200, 2600), "Electricity bill (DESCO)")
            add(month + timedelta(days=6), "Bills", 1200, "Internet")
            add(month + timedelta(days=7), "Bills", 1080, "Gas bill (Titas)")
            for d in (2, 17):
                add(month + timedelta(days=d), "Bills", money(300, 500, 50), "Mobile recharge")
            add(month + timedelta(days=11), "Entertainment", 650, "Netflix")

            # Day to day
            for d in range(days):
                day = month + timedelta(days=d)
                add(day, "Food", money(120, 450), rng.choice(FOOD))
                if rng.random() < 0.3:
                    add(day, "Food", money(80, 300), rng.choice(FOOD))
                if day.weekday() == 4:  # Friday shopping
                    add(day, "Food", money(1500, 3200, 50), rng.choice(GROCERIES))
                if rng.random() < 0.8:
                    note, low, high = rng.choice(RIDES)
                    add(day, "Transport", money(low, high), note)

            # Occasional
            for _ in range(rng.randint(1, 3)):
                add(
                    month + timedelta(days=rng.randint(0, days - 1)),
                    "Shopping",
                    money(800, 6000, 50),
                    rng.choice(SHOPPING),
                )
            for _ in range(rng.randint(0, 2)):
                add(
                    month + timedelta(days=rng.randint(0, days - 1)),
                    "Health",
                    money(300, 3000, 50),
                    rng.choice(HEALTH),
                )
            for _ in range(rng.randint(1, 3)):
                add(
                    month + timedelta(days=rng.randint(0, days - 1)),
                    "Entertainment",
                    money(300, 1500, 50),
                    rng.choice(FUN),
                )
            if rng.random() < 0.35:
                add(
                    month + timedelta(days=rng.randint(0, days - 1)),
                    "Education",
                    money(900, 3500, 100),
                    "Online course",
                )

            budgets += [
                Budget(user=user, category=cats[name], month=month, amount=Decimal(amount))
                for name, amount in BUDGETS.items()
            ]

        Transaction.objects.bulk_create(rows, batch_size=500)
        Budget.objects.bulk_create(budgets)
        return len(rows), len(budgets)
