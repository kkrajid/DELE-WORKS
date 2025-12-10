"""
Authentication Views
Handles user registration, login, email verification, and password reset.
"""
import logging
from datetime import timedelta

# Django imports
from django.contrib.auth import authenticate
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.conf import settings
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.encoding import force_str, force_bytes
from django.utils.html import strip_tags
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

# Django REST Framework imports
from rest_framework import status, generics, serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

# Third-party imports
from knox.models import AuthToken
from knox.views import LoginView as KnoxLoginView

# Local imports
from .pagination import StandardResultsSetPagination
from ..models import User
from ..serializers import (
    UserRegistrationSerializer,
    ResendVerificationSerializer,
    PasswordResetRequestSerializer,
    SetNewPasswordSerializer,
    UserSerializer,
)
from ..tasks import log_login_attempt_task, update_user_last_login_task
from ..throttling import LoginRateThrottle, ResendVerificationThrottle

logger = logging.getLogger(__name__)


class RegisterView(generics.GenericAPIView):
    """User registration endpoint."""
    serializer_class = UserRegistrationSerializer
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            
            user_data = {
                'email': serializer.validated_data['email'],
                'password': serializer.validated_data['password'],
            }
            
            user = User.objects.create_user(**user_data)
            
            try:
                user.send_verification_email(request)
                return Response(
                    {
                        "message": "Registration successful. Verification email sent.",
                        "code": "success",
                        "email": user.email
                    },
                    status=status.HTTP_201_CREATED
                )
            except Exception as e:
                logger.error(f"Email sending failed: {str(e)}")
                return Response(
                    {
                        "message": "Registration successful but verification email failed.",
                        "code": "email_failed",
                        "email": user.email
                    },
                    status=status.HTTP_201_CREATED
                )
                
        except serializers.ValidationError as e:
            logger.warning(f"Validation error: {str(e.detail)}")
            return Response(
                e.detail,
                status=status.HTTP_400_BAD_REQUEST
            )
            
        except Exception as e:
            logger.error(f"Registration error: {str(e)}")
            return Response(
                {
                    "message": "Registration failed due to server error.",
                    "code": "server_error"
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class LoginView(KnoxLoginView):
    """User login endpoint with Knox token authentication."""
    permission_classes = [AllowAny]
    throttle_classes = [LoginRateThrottle]

    def get_client_ip(self, request):
        """Extract client IP address from request."""
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0]
        else:
            ip = request.META.get('REMOTE_ADDR')
        return ip

    def log_login_attempt(self, request, user, success):
        """Log login attempt asynchronously via Celery."""
        try:
            ip_address = self.get_client_ip(request)
            user_agent = request.META.get('HTTP_USER_AGENT', '')
            user_id = user.id if user else None
            
            log_login_attempt_task.delay(user_id, ip_address, user_agent, success)
        except Exception as e:
            logger.error(f"Error dispatching login attempt task: {str(e)}")

    def post(self, request, format=None):
        email = request.data.get('email')
        password = request.data.get('password')

        if not email or not password:
            return Response(
                {'error': 'Both email and password are required.', 'code': 'missing_credentials'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Optimize: Single query with only needed fields
        try:
            user = User.objects.only(
                'id', 'email', 'username', 'role', 'is_active', 'is_verified',
                'failed_login_attempts', 'last_failed_login'
            ).get(email=email)
        except User.DoesNotExist:
            self.log_login_attempt(request, None, False)
            return Response(
                {'error': 'Invalid email or password.', 'code': 'invalid_credentials'},
                status=status.HTTP_401_UNAUTHORIZED
            )

        # Pre-check account status before authentication (faster failure)
        if not user.is_active:
            self.log_login_attempt(request, user, False)
            return Response(
                {'error': 'Your account is deactivated.', 'code': 'account_deactivated'},
                status=status.HTTP_403_FORBIDDEN
            )
            
        if not user.is_verified:
            self.log_login_attempt(request, user, False)
            return Response(
                {'error': 'Your account is not verified.', 'code': 'account_not_verified'},
                status=status.HTTP_403_FORBIDDEN
            )

        # Check for locked account
        if user.failed_login_attempts >= 5 and user.last_failed_login:
            lock_time = timezone.now() - user.last_failed_login
            if lock_time < timedelta(minutes=30):
                return Response(
                    {'error': 'Account locked. Try again later.', 'code': 'account_locked'},
                    status=status.HTTP_423_LOCKED
                )

        # Authenticate user (this will fetch full user object if needed)
        authenticated_user = authenticate(request, email=email, password=password)

        if authenticated_user is not None:
            # Use the authenticated user (fresh from DB)
            user = authenticated_user
            
            # Reset failed attempts if needed (optimize: only update if needed)
            if user.failed_login_attempts > 0:
                user.failed_login_attempts = 0
                user.save(update_fields=['failed_login_attempts'])
            
            # Async operations (non-blocking)
            self.log_login_attempt(request, user, True)
            ip_addr = self.get_client_ip(request)
            update_user_last_login_task.delay(user.id, ip_addr)
            
            # Create Knox token
            instance, token = AuthToken.objects.create(user)
            
            # Optimize: Serialize user with minimal fields for response
            user_data = {
                'id': str(user.id),
                'email': user.email,
                'username': user.username,
                'role': user.role,
                'is_active': user.is_active,
                'is_verified': user.is_verified,
            }
            
            return Response({
                'expiry': instance.expiry,
                'token': token,
                'user': user_data
            }, status=status.HTTP_200_OK)
        else:
            # Invalid password - update failed attempts
            user.failed_login_attempts += 1
            user.last_failed_login = timezone.now()
            user.save(update_fields=['failed_login_attempts', 'last_failed_login'])
            self.log_login_attempt(request, user, False)

            return Response(
                {'error': 'Invalid email or password.', 'code': 'invalid_credentials'},
                status=status.HTTP_401_UNAUTHORIZED
            )


class ResendVerificationEmailView(APIView):
    """Resend email verification endpoint."""
    permission_classes = [AllowAny]
    throttle_classes = [ResendVerificationThrottle]

    def post(self, request):
        try:
            serializer = ResendVerificationSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            email = serializer.validated_data['email']
            # Optimize: only fetch needed fields
            user = User.objects.only('id', 'email', 'username', 'is_verified').get(email=email)
            user.send_verification_email(request)
            logger.info(f"Verification email resent to {email}")
            return Response(
                {"message": "Verification email resent successfully"},
                status=status.HTTP_200_OK
            )
        except serializers.ValidationError as e:
            logger.warning(f"Validation error during resend verification: {str(e)}")
            
            error_message = str(e)
            error_code = "validation_error"
            
            if "already verified" in error_message.lower():
                error_code = "already_verified"
                error_message = "Email is already verified"
            elif "does not exist" in error_message.lower():
                error_code = "user_not_found"
                error_message = "User with this email does not exist"
                
            return Response(
                {"error": error_message, "code": error_code},
                status=status.HTTP_400_BAD_REQUEST
            )
        except User.DoesNotExist:
            logger.warning(f"Resend verification requested for non-existent email: {request.data.get('email', '')}")
            return Response(
                {"error": "User with this email does not exist", "code": "user_not_found"},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            logger.error(f"Unexpected error during resend verification: {str(e)}")
            return Response(
                {"error": "Failed to resend verification email. Please try again later.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class VerifyEmailView(APIView):
    """Email verification endpoint."""
    permission_classes = [AllowAny]

    def get(self, request, uidb64, token):
        try:
            uid = force_str(urlsafe_base64_decode(uidb64))
            # Optimize: only fetch needed fields
            user = User.objects.only('id', 'email', 'username', 'is_verified').get(id=uid)
            
            if not default_token_generator.check_token(user, token):
                logger.warning(f"Invalid or expired token for user {uid}")
                if user.is_verified:
                    return Response(
                        {"error": "User already verified", "code": "already_verified"},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                return Response(
                    {"error": "Token is invalid or expired", "code": "invalid_token", "email": user.email},
                    status=status.HTTP_400_BAD_REQUEST
                )
                
            if user.is_verified:
                logger.info(f"User {user.username} already verified")
                return Response(
                    {"message": "Email already verified", "code": "already_verified"},
                    status=status.HTTP_200_OK
                )
                
            user.is_verified = True
            user.save(update_fields=['is_verified'])
            logger.info(f"User {user.username} verified their email")
            return Response(
                {"message": "Email verified successfully"},
                status=status.HTTP_200_OK
            )
        except (TypeError, ValueError, OverflowError):
            logger.error(f"Email verification error: Invalid uidb64 format {uidb64}")
            return Response(
                {"error": "Invalid verification link", "code": "invalid_link"},
                status=status.HTTP_400_BAD_REQUEST
            )
        except User.DoesNotExist:
            logger.error(f"Email verification error: User with ID {uidb64} not found")
            return Response(
                {"error": "User not found", "code": "user_not_found"},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            logger.error(f"Unexpected error during email verification: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class PasswordResetRequestView(generics.GenericAPIView):
    """Password reset request endpoint."""
    serializer_class = PasswordResetRequestSerializer
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            email = serializer.validated_data['email']
            # Optimize: only fetch needed fields
            user = User.objects.only('id', 'email', 'username').get(email=email)
            token = default_token_generator.make_token(user)
            uid = urlsafe_base64_encode(force_bytes(str(user.id)))
            frontend_domain = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
            reset_url = f"{frontend_domain}/password-reset-confirm/{uid}/{token}"
            subject = "Password Reset Request"
            html_message = render_to_string('password_reset_email.html', {
                'user': user,
                'protocol': 'http',
                'domain': frontend_domain.replace('http://', ''),
                'uid': uid,
                'token': token,
                'reset_url': reset_url,
            })
            plain_message = strip_tags(html_message)
            send_mail(
                subject,
                plain_message,
                settings.DEFAULT_FROM_EMAIL,
                [email],
                html_message=html_message,
                fail_silently=False,
            )
            logger.info(f"Password reset email sent to {email}")
            return Response(
                {"message": "Password reset email sent successfully"},
                status=status.HTTP_200_OK
            )
        except User.DoesNotExist:
            logger.warning(f"Password reset requested for non-existent email: {email}")
            return Response(
                {"error": "No user found with this email address", "code": "user_not_found"},
                status=status.HTTP_404_NOT_FOUND
            )
        except serializers.ValidationError as e:
            logger.warning(f"Validation error during password reset: {str(e)}")
            return Response(
                {"error": str(e), "code": "validation_error"},
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            logger.error(f"Failed to process password reset request: {str(e)}")
            return Response(
                {"error": "Failed to send password reset email. Please try again later.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class PasswordResetConfirmView(generics.GenericAPIView):
    """Password reset confirmation endpoint."""
    serializer_class = SetNewPasswordSerializer
    permission_classes = [AllowAny]

    def get(self, request, uidb64, token):
        """Validate password reset token."""
        try:
            uid = force_str(urlsafe_base64_decode(uidb64))
            # Optimize: only fetch needed fields
            user = User.objects.only('id', 'email', 'username').get(id=uid)
            if not default_token_generator.check_token(user, token):
                logger.warning(f"Invalid or expired token for user {uid}")
                return Response(
                    {"error": "Token is invalid or expired", "code": "invalid_token"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            logger.info(f"Valid password reset token for user {user.username}")
            return Response(
                {"message": "Token is valid", "uidb64": uidb64, "token": token},
                status=status.HTTP_200_OK
            )
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            logger.warning(f"Invalid user ID {uidb64} for password reset")
            return Response(
                {"error": "Invalid user ID or token", "code": "invalid_uid"},
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            logger.error(f"Unexpected error during password reset token validation: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred during token validation.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def post(self, request):
        """Reset password with validated token."""
        try:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            user = serializer.validated_data['user']
            user.set_password(serializer.validated_data['password'])
            user.save(update_fields=['password'])
            
            # Invalidate all Knox tokens for this user after password reset (async would be better but needs user object)
            AuthToken.objects.filter(user=user).only('id').delete()
            
            logger.info(f"Password reset successful for {user.username}")
            return Response(
                {"message": "Password reset successfully"},
                status=status.HTTP_200_OK
            )
        except serializers.ValidationError as e:
            logger.warning(f"Validation error during password reset confirm: {str(e)}")
            error_message = str(e)
            error_code = "validation_error"
            if error_message == "Token is invalid or expired":
                error_code = "invalid_token"
            elif error_message == "Invalid user ID or token":
                error_code = "invalid_uid"
            elif error_message == "Passwords do not match.":
                error_code = "password_mismatch"
            return Response(
                {"error": error_message, "code": error_code},
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            logger.error(f"Unexpected error during password reset confirm: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred during password reset.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

