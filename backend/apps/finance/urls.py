from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import BudgetViewSet, CategoryViewSet, SummaryView, TransactionViewSet, TrendView

router = SimpleRouter()
router.register("categories", CategoryViewSet, basename="category")
router.register("transactions", TransactionViewSet, basename="transaction")
router.register("budgets", BudgetViewSet, basename="budget")

urlpatterns = [
    path("summary/", SummaryView.as_view(), name="summary"),
    path("summary/trend/", TrendView.as_view(), name="summary-trend"),
    *router.urls,
]
