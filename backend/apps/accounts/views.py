from django.conf import settings
from django.contrib.auth import authenticate
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import generics, permissions, status
from rest_framework.exceptions import AuthenticationFailed, NotAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer

from . import services
from .serializers import (
    AccessTokenSerializer,
    AuthResponseSerializer,
    ChangePasswordSerializer,
    LoginSerializer,
    RegisterSerializer,
    UserSerializer,
)


def _auth_response(user, status_code=status.HTTP_200_OK) -> Response:
    access, refresh = services.issue_tokens(user)
    response = Response({"access": access, "user": UserSerializer(user).data}, status=status_code)
    services.set_refresh_cookie(response, refresh)
    return response


class PublicAuthView(APIView):
    permission_classes = [permissions.AllowAny]
    authentication_classes = []

    def get_authenticate_header(self, request):
        # Without authentication classes DRF would turn 401s into 403s; a failed login is a 401.
        return 'Bearer realm="api"'


@extend_schema(tags=["auth"])
class RegisterView(PublicAuthView):
    @extend_schema(
        summary="Sign up (also creates the default categories)",
        request=RegisterSerializer,
        responses={201: AuthResponseSerializer},
    )
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = services.register_user(**serializer.validated_data)
        return _auth_response(user, status.HTTP_201_CREATED)


@extend_schema(tags=["auth"])
class LoginView(PublicAuthView):
    @extend_schema(
        summary="Log in: access token in the body, refresh token as an httpOnly cookie",
        request=LoginSerializer,
        responses={200: AuthResponseSerializer},
    )
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            request,
            email=serializer.validated_data["email"].lower(),
            password=serializer.validated_data["password"],
        )
        if user is None:
            raise AuthenticationFailed("Incorrect email or password.")
        return _auth_response(user)


@extend_schema(tags=["auth"])
class RefreshView(PublicAuthView):
    @extend_schema(
        summary="New access token from the refresh cookie (the cookie is rotated)",
        request=None,
        responses={200: AccessTokenSerializer},
    )
    def post(self, request):
        refresh = request.COOKIES.get(settings.REFRESH_COOKIE["key"])
        if not refresh:
            raise NotAuthenticated("No refresh token. Please log in.")
        serializer = TokenRefreshSerializer(data={"refresh": refresh})
        try:
            serializer.is_valid(raise_exception=True)
        except (TokenError, AuthenticationFailed):  # expired, revoked, or the user is gone/inactive
            response = Response(
                {"error": "token_not_valid", "detail": "Session expired. Please log in again."},
                status=status.HTTP_401_UNAUTHORIZED,
            )
            services.clear_refresh_cookie(response)
            return response
        response = Response({"access": serializer.validated_data["access"]})
        if "refresh" in serializer.validated_data:
            services.set_refresh_cookie(response, serializer.validated_data["refresh"])
        return response


@extend_schema(tags=["auth"])
class LogoutView(PublicAuthView):
    @extend_schema(
        summary="Log out: revoke the refresh token and clear the cookie",
        request=None,
        responses={204: OpenApiResponse(description="Logged out")},
    )
    def post(self, request):
        services.blacklist_quietly(request.COOKIES.get(settings.REFRESH_COOKIE["key"]))
        response = Response(status=status.HTTP_204_NO_CONTENT)
        services.clear_refresh_cookie(response)
        return response


@extend_schema(tags=["auth"])
class MeView(generics.RetrieveUpdateAPIView):
    """The current user. PATCH can change the display name."""

    serializer_class = UserSerializer
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return self.request.user


@extend_schema(tags=["auth"])
class ChangePasswordView(APIView):
    @extend_schema(
        summary="Change password (signs out other devices)",
        request=ChangePasswordSerializer,
        responses={200: AuthResponseSerializer},
    )
    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        services.change_password(request.user, serializer.validated_data["new_password"])
        # Keep this device signed in with a fresh token pair.
        return _auth_response(request.user)
