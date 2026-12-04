from django.db import connection
from django.http import JsonResponse
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.decorators import api_view, authentication_classes, permission_classes, throttle_classes
from rest_framework.response import Response


@extend_schema(
    tags=["health"],
    summary="Health check (used by the frontend to detect a sleeping server)",
    responses=inline_serializer("Health", {"status": serializers.CharField()}),
)
@api_view(["GET"])
@authentication_classes([])
@permission_classes([])
@throttle_classes([])
def health(request):
    connection.ensure_connection()
    return Response({"status": "ok"})


def not_found(request, exception=None):
    return JsonResponse({"error": "not_found", "detail": "Not found."}, status=404)


def server_error(request):
    return JsonResponse({"error": "server_error", "detail": "Internal server error."}, status=500)
