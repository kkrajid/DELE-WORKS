"""
Task Management Views
Handles all API endpoints for user authentication, projects, tasks, and reports.
"""
import logging
from datetime import timedelta, datetime

# Django imports
from django.contrib.auth import authenticate
from django.contrib.auth.tokens import default_token_generator
from django.core.cache import cache
from django.core.mail import send_mail
from django.conf import settings
from django.db.models import Q, Count, Sum
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.encoding import force_str, force_bytes
from django.utils.html import strip_tags
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

# Django REST Framework imports
from rest_framework import viewsets, status, generics, filters, serializers
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

# Third-party imports
from django_filters.rest_framework import DjangoFilterBackend
from knox.models import AuthToken
from knox.views import LoginView as KnoxLoginView

# Local imports
from .models import User, Project, Task, TaskReport, LoginAttempt, Epic, Sprint
from .permissions import (
    IsSuperAdmin,
    IsAdminOrHigher,
    IsProjectMemberOrAdmin,
    CanModifyProject,
    IsTaskAssigneeOrCreatorOrAdmin,
    IsReportOwnerOrAdmin,
    IsSelf,
    IsVerified,
)
from .serializers import (
    UserRegistrationSerializer,
    ResendVerificationSerializer,
    PasswordResetRequestSerializer,
    SetNewPasswordSerializer,
    UserSerializer,
    ProjectSerializer,
    TaskSerializer,
    TaskReportSerializer,
    LoginAttemptSerializer,
    EpicSerializer,
    SprintSerializer,
)
from .services import DashboardService
from .tasks import log_login_attempt_task, update_user_last_login_task
from .throttling import LoginRateThrottle, ResendVerificationThrottle

logger = logging.getLogger(__name__)


class RegisterView(generics.GenericAPIView):
    serializer_class = UserRegistrationSerializer
    permission_classes = []

    def post(self, request):
        try:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            
            # Only use email for registration, username will be auto-generated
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
    permission_classes = [AllowAny]

    def get_client_ip(self, request):
        x_forwarded_for = request.META.get('HTTP_X_FORWARDED_FOR')
        if x_forwarded_for:
            ip = x_forwarded_for.split(',')[0]
        else:
            ip = request.META.get('REMOTE_ADDR')
        return ip

    def log_login_attempt(self, request, user, success):
        # Offload to Celery
        try:
            ip_address = self.get_client_ip(request)
            user_agent = request.META.get('HTTP_USER_AGENT', '')
            user_id = user.id if user else None
            
            # Fire and forget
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

        try:
            user = User.objects.get(email=email)
        except User.DoesNotExist:
            self.log_login_attempt(request, None, False)
            return Response(
                {'error': 'Invalid email or password.', 'code': 'invalid_credentials'},
                status=status.HTTP_401_UNAUTHORIZED
            )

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

        user = authenticate(request, email=email, password=password)

        if user is not None:
            if user.failed_login_attempts > 0:
                user.failed_login_attempts = 0
                user.save(update_fields=['failed_login_attempts'])
            
            self.log_login_attempt(request, user, True)
            
            # Async update last login IP/Time
            ip_addr = self.get_client_ip(request)
            update_user_last_login_task.delay(user.id, ip_addr)
            
            # Knox Token Creation (Without Session Login)
            instance,token = AuthToken.objects.create(user)
            
            return Response({
                'expiry': instance.expiry,
                'token': token,
                'user': UserSerializer(user).data
            }, status=status.HTTP_200_OK)
        else:
            try:
                user = User.objects.get(email=email)
                user.failed_login_attempts += 1
                user.last_failed_login = timezone.now()
                user.save(update_fields=['failed_login_attempts', 'last_failed_login'])
                self.log_login_attempt(request, user, False)
            except User.DoesNotExist:
                 self.log_login_attempt(request, None, False)

            return Response(
                {'error': 'Invalid email or password.', 'code': 'invalid_credentials'},
                status=status.HTTP_401_UNAUTHORIZED
            )



class ResendVerificationEmailView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ResendVerificationThrottle]

    def post(self, request):
        try:
            serializer = ResendVerificationSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            email = serializer.validated_data['email']
            user = User.objects.get(email=email)
            user.send_verification_email(request)
            logger.info(f"Verification email resent to {email}")
            return Response(
                {"message": "Verification email resent successfully"},
                status=status.HTTP_200_OK
            )
        except serializers.ValidationError as e:
            logger.warning(f"Validation error during resend verification: {str(e)}")
            
            # Fix: Convert error messages to consistent format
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
    permission_classes = [AllowAny]

    def get(self, request, uidb64, token):
        try:
            # Fix: Use consistent token verification
            uid = force_str(urlsafe_base64_decode(uidb64))
            user = User.objects.get(id=uid)
            
            # Fix: Use default_token_generator consistently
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
            user.save()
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
    serializer_class = PasswordResetRequestSerializer
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            email = serializer.validated_data['email']
            user = User.objects.get(email=email)
            token = default_token_generator.make_token(user)
            uid = urlsafe_base64_encode(force_bytes(str(user.id)))
            frontend_domain = getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
            # Ensure protocol is not duplicated by using frontend_domain directly
            reset_url = f"{frontend_domain}/password-reset-confirm/{uid}/{token}"
            subject = "Password Reset Request"
            html_message = render_to_string('password_reset_email.html', {
                'user': user,
                'protocol': 'http',  # Hardcode for now to avoid duplication
                'domain': frontend_domain.replace('http://', ''),  # Remove 'http://' to prevent duplication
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
    serializer_class = SetNewPasswordSerializer
    permission_classes = [AllowAny]

    def get(self, request, uidb64, token):
        try:
            uid = force_str(urlsafe_base64_decode(uidb64))
            user = User.objects.get(id=uid)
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
        try:
            serializer = self.get_serializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            user = serializer.validated_data['user']
            user.set_password(serializer.validated_data['password'])
            user.save()
            
            # Invalidate all Knox tokens for this user after password reset
            from knox.models import AuthToken
            AuthToken.objects.filter(user=user).delete()
            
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

class StandardResultsSetPagination(PageNumberPagination):
    page_size = 20
    page_size_query_param = 'page_size'
    max_page_size = 100

class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    filter_backends = [filters.SearchFilter, DjangoFilterBackend]
    search_fields = ['username', 'email']
    filterset_fields = ['role', 'is_active']
    permission_classes = [IsSuperAdmin | (IsAdminOrHigher & IsSelf)]

    def get_queryset(self):
        try:
            user = self.request.user
            queryset = User.objects.all()
            # For non-SuperAdmin and non-Admin users (regular Users), restrict to self
            if user.role == 'User':
                return queryset.filter(id=user.id)
            # SuperAdmin and Admin can see all users
            return queryset
        except Exception as e:
            logger.error(f"Unexpected error in UserViewSet get_queryset: {str(e)}")
            raise

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            # Allow Admin or higher to list/retrieve all users
            return [IsAuthenticated(), IsVerified(), IsAdminOrHigher()]
        if self.action in ['create', 'update', 'partial_update', 'destroy', 'change_role', 'deactivate', 'activate']:
            # Restrict to SuperAdmin for create/update/delete actions
            return [IsSuperAdmin()]
        return super().get_permissions()

    @action(detail=True, methods=['post'])
    def deactivate(self, request, pk=None):
        try:
            user = self.get_object()
            if user == request.user:
                return Response(
                    {"error": "Cannot deactivate your own account", "code": "self_deactivation"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            user.is_active = False
            user.save()
            # Invalidate all Knox tokens for deactivated user
            from knox.models import AuthToken
            AuthToken.objects.filter(user=user).delete()
            logger.info(f"User {user.username} deactivated by {request.user.username}")
            return Response(
                {"message": "User deactivated successfully"},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error during user deactivation: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred during deactivation.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def activate(self, request, pk=None):
        try:
            user = self.get_object()
            user.is_active = True
            user.save()
            logger.info(f"User {user.username} activated by {request.user.username}")
            return Response(
                {"message": "User activated successfully"},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error during user activation: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred during activation.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def change_role(self, request, pk=None):
        try:
            user = self.get_object()
            new_role = request.data.get('role')
            if not request.user.is_superuser or request.user.role != 'SuperAdmin':
                return Response(
                    {"error": "Only SuperAdmin can change roles", "code": "permission_denied"},
                    status=status.HTTP_403_FORBIDDEN
                )
            if new_role not in dict(User.ROLE_CHOICES).keys():
                return Response(
                    {"error": "Invalid role", "code": "invalid_role"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            if user == request.user:
                return Response(
                    {"error": "Cannot change your own role", "code": "self_role_change"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            user.role = new_role
            user.save()
            logger.info(f"User {user.username} role changed to {new_role} by {request.user.username}")
            return Response(
                {"status": "role updated", "new_role": new_role},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error during role change: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred during role change.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
class ProjectViewSet(viewsets.ModelViewSet):
    serializer_class = ProjectSerializer
    permission_classes = [IsAuthenticated, IsVerified, IsAdminOrHigher]
    pagination_class = StandardResultsSetPagination
    filter_backends = [filters.SearchFilter, DjangoFilterBackend]
    search_fields = ['name', 'description']
    filterset_fields = {
        'is_active': ['exact'],
        'created_by': ['exact'],
        'start_date': ['gte', 'lte', 'exact'],
        'end_date': ['gte', 'lte', 'exact'],
    }

    def get_queryset(self):
        try:
            user = self.request.user
            queryset = Project.objects.annotate(
                member_count=Count('members'),
                task_count=Count('tasks')
            ).order_by('-created_at')  # Fix UnorderedObjectListWarning
            if user.role == 'SuperAdmin':
                return queryset
            elif user.role == 'Admin':
                return queryset.filter(Q(created_by=user) | Q(members=user)).distinct()
            else:  # User role
                return queryset.filter(members=user)  # Users can only view Projects they are members of
        except Exception as e:
            logger.error(f"Unexpected error in ProjectViewSet get_queryset: {str(e)}")
            raise

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy', 'add_member', 'remove_member']:
            return [IsAuthenticated(), IsVerified(), IsAdminOrHigher()]
        return [IsAuthenticated(), IsVerified(), IsProjectMemberOrAdmin()]

    def perform_create(self, serializer):
        try:
            members = serializer.validated_data.pop('members', [])
            project = serializer.save(created_by=self.request.user)
            project.members.set(members)
            project.members.add(self.request.user)
            
            # Send notification to all members
            self._send_project_notification(
                project, 
                members + [self.request.user],
                'created'
            )
        except Exception as e:
            logger.error(f"Unexpected error during project creation: {str(e)}")
            raise ValidationError("Failed to create project.")

    @action(detail=True, methods=['post'])
    def add_member(self, request, pk=None):
        try:
            project = self.get_object()
            user_id = request.data.get('user_id')
            if not user_id:
                return Response(
                    {"error": "user_id is required", "code": "missing_user_id"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            user = User.objects.get(id=user_id)
            if project.members.filter(id=user_id).exists():
                return Response(
                    {"error": "User is already a member", "code": "already_member"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            project.members.add(user)
            
            # Send notification to the new member
            self._send_project_notification(project, [user], 'member_added')
            
            logger.info(f"User {user.username} added to project {project.name} by {request.user.username}")
            return Response(
                {"status": "member added"},
                status=status.HTTP_200_OK
            )
        except User.DoesNotExist:
            logger.warning(f"Attempt to add non-existent user {user_id} to project")
            return Response(
                {"error": "User not found", "code": "user_not_found"},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            logger.error(f"Unexpected error during add member: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while adding member.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def _send_project_notification(self, project, users, notification_type):
        try:
            frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:3000')
            project_url = f"{frontend_url}/projects/{project.id}"
            
            for user in users:
                if user == project.created_by and notification_type == 'created':
                    continue  # Don't send notification to creator
                    
                subject = f"You've been added to project {project.name}"
                if notification_type == 'created':
                    subject = f"New project: {project.name}"
                
                html_message = render_to_string('project_notification.html', {
                    'user': user,
                    'project': project,
                    'project_url': project_url,
                    'notification_type': notification_type
                })
                plain_message = strip_tags(html_message)
                
                send_mail(
                    subject,
                    plain_message,
                    settings.DEFAULT_FROM_EMAIL,
                    [user.email],
                    html_message=html_message,
                    fail_silently=False,
                )
                logger.info(f"Project notification sent to {user.email}")
        except Exception as e:
            logger.error(f"Failed to send project notification: {str(e)}")

    @action(detail=True, methods=['post'])
    def remove_member(self, request, pk=None):
        try:
            project = self.get_object()
            user_id = request.data.get('user_id')
            if not user_id:
                return Response(
                    {"error": "user_id is required", "code": "missing_user_id"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            user = User.objects.get(id=user_id)
            if not project.members.filter(id=user_id).exists():
                return Response(
                    {"error": "User is not a member", "code": "not_member"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            if user == request.user and request.user.role != 'SuperAdmin':
                return Response(
                    {"error": "Cannot remove yourself from project", "code": "self_removal"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            project.members.remove(user)
            logger.info(f"User {user.username} removed from project {project.name} by {request.user.username}")
            return Response(
                {"status": "member removed"},
                status=status.HTTP_200_OK
            )
        except User.DoesNotExist:
            logger.warning(f"Attempt to remove non-existent user {user_id} from project")
            return Response(
                {"error": "User not found", "code": "user_not_found"},
                status=status.HTTP_404_NOT_FOUND
            )
        except Exception as e:
            logger.error(f"Unexpected error during remove member: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while removing member.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def stats(self, request, pk=None):
        try:
            project = self.get_object()
            task_status = Task.objects.filter(project=project).values('status').annotate(
                count=Count('status')
            )
            overdue_tasks = Task.objects.filter(
                project=project,
                due_date__lt=timezone.now().date(),
                status__in=['To Do', 'In Progress']
            ).count()
            total_hours = TaskReport.objects.filter(task__project=project).aggregate(
                total=Sum('worked_hours')
            )['total'] or 0
            return Response({
                'task_status': task_status,
                'overdue_tasks': overdue_tasks,
                'total_hours': total_hours,
                'member_count': project.members.count(),
            })
        except Exception as e:
            logger.error(f"Unexpected error during project stats: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while retrieving stats.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    @action(detail=True, methods=['get'])
    def members(self, request, pk=None):
        try:
            project = self.get_object()
            members = project.members.all()
            serializer = UserSerializer(members, many=True)
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Error fetching project members: {str(e)}")
            return Response(
                {"error": "Error fetching members", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [IsAuthenticated, IsVerified, IsTaskAssigneeOrCreatorOrAdmin]
    pagination_class = StandardResultsSetPagination
    filter_backends = [filters.SearchFilter, DjangoFilterBackend]
    search_fields = ['title', 'description']
    filterset_fields = {
        'status': ['exact', 'in'],
        'priority': ['exact', 'gte', 'lte'],
        'due_date': ['exact', 'gte', 'lte'],
        'project': ['exact'],
        'assigned_to': ['exact'],
        'created_by': ['exact'],
    }

    def get_queryset(self):
        try:
            user = self.request.user
            queryset = Task.objects.select_related('project', 'assigned_to', 'created_by')
            if user.role == 'SuperAdmin':
                return queryset
            elif user.role == 'Admin':
                return queryset.filter(
                    Q(project__created_by=user) | Q(project__members=user)
                ).distinct()
            else:  # User role
                return queryset.filter(assigned_to=user)
        except Exception as e:
            logger.error(f"Unexpected error in TaskViewSet get_queryset: {str(e)}")
            raise

    def get_permissions(self):
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAuthenticated(), IsVerified(), IsAdminOrHigher()]
        return super().get_permissions()

    def perform_create(self, serializer):
        try:
            task = serializer.save(created_by=self.request.user)
            
            # Send notification to the assigned user
            self._send_task_notification(task)
        except Exception as e:
            logger.error(f"Unexpected error during task creation: {str(e)}")
            raise ValidationError("Failed to create task.")

    def perform_update(self, serializer):
        try:
            old_task = self.get_object()
            new_assigned_to = serializer.validated_data.get('assigned_to')
            
            task = serializer.save()
            
            # Send notification if assignee changed
            if new_assigned_to and new_assigned_to != old_task.assigned_to:
                self._send_task_notification(task)
        except Exception as e:
            logger.error(f"Unexpected error during task update: {str(e)}")
            raise ValidationError("Failed to update task.")

    def _send_task_notification(self, task):
        try:
            frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:3000')
            task_url = f"{frontend_url}/tasks/{task.id}"
            
            subject = f"New task assigned: {task.title}"
            
            html_message = render_to_string('task_assignment.html', {
                'user': task.assigned_to,
                'task': task,
                'project': task.project,
                'task_url': task_url
            })
            plain_message = strip_tags(html_message)
            
            send_mail(
                subject,
                plain_message,
                settings.DEFAULT_FROM_EMAIL,
                [task.assigned_to.email],
                html_message=html_message,
                fail_silently=False,
            )
            logger.info(f"Task assignment notification sent to {task.assigned_to.email}")
        except Exception as e:
            logger.error(f"Failed to send task notification: {str(e)}")

    @action(detail=True, methods=['post'])
    def change_status(self, request, pk=None):
        try:
            task = self.get_object()
            new_status = request.data.get('status')
            if not new_status:
                return Response(
                    {"error": "Status is required", "code": "missing_status"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            if new_status not in dict(Task.STATUS_CHOICES).keys():
                return Response(
                    {"error": "Invalid status", "code": "invalid_status"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            task.status = new_status
            if new_status == 'Completed':
                task.completed_date = timezone.now().date()
            task.save()
            logger.info(f"Task {task.title} status changed to {new_status} by {request.user.username}")
            return Response(
                TaskSerializer(task).data,
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error during task status change: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while changing task status.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    @action(detail=True, methods=['get'])
    def reports(self, request, pk=None):
        try:
            task = self.get_object()
            reports = task.reports.all()
            serializer = TaskReportSerializer(reports, many=True)
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Unexpected error during task reports retrieval: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while retrieving reports.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class TaskReportViewSet(viewsets.ModelViewSet):
    serializer_class = TaskReportSerializer
    permission_classes = [IsAuthenticated, IsVerified, IsReportOwnerOrAdmin]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend]
    filterset_fields = {
        'task': ['exact'],
        'report_date': ['exact', 'gte', 'lte'],
        'user': ['exact'],
    }

    def get_queryset(self):
        try:
            user = self.request.user
            queryset = TaskReport.objects.select_related('task', 'user')
            if user.role == 'SuperAdmin':
                return queryset
            elif user.role == 'Admin':
                return queryset.filter(task__project__in=Project.objects.filter(
                    Q(created_by=user) | Q(members=user)
                ).distinct())
            else:  # User role
                return queryset.filter(user=user)
        except Exception as e:
            logger.error(f"Unexpected error in TaskReportViewSet get_queryset: {str(e)}")
            raise

    def perform_create(self, serializer):
        try:
            serializer.save(user=self.request.user)
        except Exception as e:
            logger.error(f"Unexpected error during task report creation: {str(e)}")
            raise ValidationError("Failed to create task report.")

    @action(detail=False, methods=['get'])
    def summary(self, request):
        try:
            date_from = request.query_params.get('from', 
                (timezone.now() - timedelta(days=30)).date().isoformat())
            date_to = request.query_params.get('to', timezone.now().date().isoformat())
            reports = self.get_queryset().filter(
                report_date__gte=date_from,
                report_date__lte=date_to
            )
            daily_summary = reports.values('report_date').annotate(
                total_hours=Sum('worked_hours'),
                task_count=Count('task', distinct=True)
            ).order_by('report_date')
            project_summary = reports.values('task__project__name').annotate(
                total_hours=Sum('worked_hours'),
                task_count=Count('task', distinct=True)
            ).order_by('-total_hours')
            return Response({
                'daily_summary': daily_summary,
                'project_summary': project_summary,
                'total_hours': reports.aggregate(total=Sum('worked_hours'))['total'] or 0,
                'from_date': date_from,
                'to_date': date_to,
            })
        except ValidationError as e:
            logger.warning(f"Validation error during task report summary: {str(e)}")
            return Response(
                {"error": str(e), "code": "validation_error"},
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            logger.error(f"Unexpected error during task report summary: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while retrieving summary.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

class DashboardView(APIView):
    permission_classes = [IsAuthenticated, IsVerified]

    def get(self, request):
        try:
            user = request.user
            
            # Date Handling
            today = timezone.now().date()
            files_date_from = request.query_params.get('start_date')
            files_date_to = request.query_params.get('end_date')

            if files_date_from:
                date_from = datetime.fromisoformat(files_date_from).date()
            else:
                date_from = today - timedelta(days=30) 

            if files_date_to:
                date_to = datetime.fromisoformat(files_date_to).date()
            else:
                date_to = today

            # Cache Key Generation
            cache_key = f"dashboard_data_{user.id}_{user.role}_{date_from}_{date_to}"
            cached_data = cache.get(cache_key)

            if cached_data:
                logger.info(f"Serving dashboard data from cache for user {user.username}")
                return Response(cached_data)

            # Fetch Data from Service
            logger.info(f"Fetching dashboard data for user {user.username} ({user.role})")
            dashboard_data = DashboardService.get_dashboard_data(user, date_from, date_to)

            # Manually serialize LoginAttempt objects if present
            if 'recent_login_attempts' in dashboard_data:
                dashboard_data['recent_login_attempts'] = LoginAttemptSerializer(
                    instance=dashboard_data['recent_login_attempts'], 
                    many=True
                ).data
            
            # Cache the response (data is already JSON-serializable with DjangoJSONEncoder)
            cache.set(cache_key, dashboard_data, timeout=300) # 5 minutes TTL
            return Response(dashboard_data)
        
        except Exception as e:
            logger.error(f"Error in DashboardView: {str(e)}")
            return Response(
                {"error": "Failed to load dashboard data.", "details": str(e)}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
class LoginAttemptViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = LoginAttemptSerializer
    permission_classes = [IsSuperAdmin]
    queryset = LoginAttempt.objects.all().order_by('-timestamp')
    filter_backends = [DjangoFilterBackend]
    filterset_fields = {
        'user__username': ['exact', 'icontains'],
        'ip_address': ['exact'],
        'successful': ['exact'],
        'timestamp': ['gte', 'lte'],
    }