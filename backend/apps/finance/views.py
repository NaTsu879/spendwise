import csv
from datetime import date

from django.db.models import Count, RestrictedError
from django.http import HttpResponse
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema, extend_schema_view
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .filters import TransactionFilter
from .models import Budget, Category, Transaction
from .months import current_month, parse_month
from .serializers import (
    BudgetSerializer,
    CategorySerializer,
    CopyBudgetsSerializer,
    MonthTotalsSerializer,
    SummarySerializer,
    TransactionSerializer,
)

MONTH_PARAM = OpenApiParameter("month", OpenApiTypes.STR, description="YYYY-MM (default: this month)")


class CategoryInUse(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "category_in_use"
    default_detail = "This category still has transactions. Move them to another category first."


def month_from_query(request, param="month") -> date:
    raw = request.query_params.get(param)
    if not raw:
        return current_month()
    try:
        return parse_month(raw)
    except ValueError as exc:
        raise ValidationError({param: [str(exc)]}) from exc


class UserOwnedMixin:
    """Every queryset is filtered to the requesting user; other users' rows simply 404."""

    model = None

    def base_queryset(self):
        if getattr(self, "swagger_fake_view", False):  # schema generation
            return self.model.objects.none()
        return self.model.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


@extend_schema(tags=["categories"])
@extend_schema_view(
    list=extend_schema(summary="List your categories"),
    create=extend_schema(summary="Create a category"),
    partial_update=extend_schema(summary="Edit a category"),
    destroy=extend_schema(
        summary="Delete a category (409 if it still has transactions)",
        responses={204: None, 409: OpenApiResponse(description="Category in use")},
    ),
)
class CategoryViewSet(UserOwnedMixin, viewsets.ModelViewSet):
    model = Category
    serializer_class = CategorySerializer
    pagination_class = None
    filterset_fields = ["type"]
    search_fields = ["name"]
    ordering_fields = ["name", "type"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return self.base_queryset().annotate(transaction_count=Count("transactions"))

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
        serializer.instance.transaction_count = 0

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except RestrictedError as exc:
            count = instance.transactions.count()
            raise CategoryInUse(
                f"'{instance.name}' is used by {count} transaction{'s' if count != 1 else ''}. "
                "Move them to another category first."
            ) from exc


@extend_schema(tags=["transactions"])
@extend_schema_view(
    list=extend_schema(summary="List transactions (filter, search, paginate)"),
    create=extend_schema(summary="Add a transaction"),
    retrieve=extend_schema(summary="Get a transaction"),
    partial_update=extend_schema(summary="Edit a transaction"),
    destroy=extend_schema(summary="Delete a transaction"),
)
class TransactionViewSet(UserOwnedMixin, viewsets.ModelViewSet):
    model = Transaction
    serializer_class = TransactionSerializer
    filterset_class = TransactionFilter
    search_fields = ["note", "category__name"]
    ordering_fields = ["date", "amount", "created_at"]
    ordering = ["-date", "-id"]
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return self.base_queryset().select_related("category")

    @extend_schema(
        summary="Download transactions as CSV",
        parameters=[
            OpenApiParameter("from", OpenApiTypes.DATE, description="First day (inclusive)"),
            OpenApiParameter("to", OpenApiTypes.DATE, description="Last day (inclusive)"),
        ],
        responses={(200, "text/csv"): OpenApiTypes.STR},
    )
    @action(detail=False, methods=["get"], pagination_class=None)
    def export(self, request):
        queryset = self.filter_queryset(self.get_queryset())
        params = request.query_params
        start, end = params.get("from") or params.get("date_from"), params.get("to") or params.get("date_to")
        if start and end and start > end:
            raise ValidationError({"to": ["'to' must be on or after 'from'."]})

        name = f"spendwise-{start or 'start'}-to-{end or 'today'}.csv"
        response = HttpResponse(content_type="text/csv; charset=utf-8")
        response["Content-Disposition"] = f'attachment; filename="{name}"'
        response.write("﻿")  # BOM so Excel opens UTF-8 (৳, emoji, Bangla) correctly
        writer = csv.writer(response)
        writer.writerow(["Date", "Type", "Category", "Amount (BDT)", "Note"])
        for txn in queryset.order_by("date", "id").iterator(chunk_size=500):
            writer.writerow([txn.date.isoformat(), txn.type, txn.category.name, txn.amount, txn.note])
        return response


@extend_schema(tags=["budgets"])
@extend_schema_view(
    list=extend_schema(summary="Budgets for a month, with the amount spent so far", parameters=[MONTH_PARAM]),
    create=extend_schema(summary="Set a monthly budget for a category"),
    retrieve=extend_schema(summary="Get a budget"),
    partial_update=extend_schema(summary="Edit a budget"),
    destroy=extend_schema(summary="Delete a budget"),
)
class BudgetViewSet(UserOwnedMixin, viewsets.ModelViewSet):
    model = Budget
    serializer_class = BudgetSerializer
    pagination_class = None
    filter_backends = []
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]

    def get_queryset(self):
        queryset = self.base_queryset().select_related("category")
        if self.action == "list":
            queryset = queryset.filter(month=month_from_query(self.request))
        return queryset

    def list(self, request, *args, **kwargs):
        budgets = services.attach_spent(request.user, self.get_queryset().order_by("category__name"))
        return Response(self.get_serializer(budgets, many=True).data)

    def get_object(self):
        return services.attach_spent(self.request.user, [super().get_object()])[0]

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
        services.attach_spent(self.request.user, [serializer.instance])

    def perform_update(self, serializer):
        serializer.save()
        services.attach_spent(self.request.user, [serializer.instance])

    @extend_schema(
        summary="Copy last month's budgets into this (or the given) month",
        request=CopyBudgetsSerializer,
        responses={201: BudgetSerializer(many=True)},
    )
    @action(detail=False, methods=["post"], url_path="copy-previous")
    def copy_previous(self, request):
        serializer = CopyBudgetsSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        month = serializer.validated_data.get("month") or current_month()
        created = services.attach_spent(request.user, services.copy_previous_budgets(request.user, month))
        return Response(
            BudgetSerializer(created, many=True, context={"request": request}).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


@extend_schema(tags=["summary"])
class SummaryView(APIView):
    @extend_schema(
        summary="Month totals, spending by category and budget progress",
        parameters=[MONTH_PARAM],
        responses=SummarySerializer,
    )
    def get(self, request):
        return Response(services.monthly_summary(request.user, month_from_query(request)))


@extend_schema(tags=["summary"])
class TrendView(APIView):
    @extend_schema(
        summary="Monthly income vs expenses",
        parameters=[
            OpenApiParameter("months", OpenApiTypes.INT, description="1–24, default 6"),
            OpenApiParameter(
                "end", OpenApiTypes.STR, description="Last month, YYYY-MM (default: this month)"
            ),
        ],
        responses=MonthTotalsSerializer(many=True),
    )
    def get(self, request):
        try:
            months = int(request.query_params.get("months", 6))
        except ValueError as exc:
            raise ValidationError({"months": ["Must be a whole number."]}) from exc
        if not 1 <= months <= 24:
            raise ValidationError({"months": ["Must be between 1 and 24."]})
        end = month_from_query(request, "end")
        return Response(services.monthly_trend(request.user, end, months))
