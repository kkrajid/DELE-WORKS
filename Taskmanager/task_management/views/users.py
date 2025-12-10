"""
User Management Views
Handles user CRUD operations and user management actions.
"""
import logging

# Django REST Framework imports
from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

# Django imports
from django.utils.html import strip_tags
from django.utils import timezone
from django.db.models import Q

# Third-party imports
from django_filters.rest_framework import DjangoFilterBackend
from knox.models import AuthToken

# Local imports
from .pagination import StandardResultsSetPagination, UserManagementPagination
from ..models import User
from ..permissions import IsSuperAdmin, IsAdminOrHigher, IsSelf, IsVerified
from ..serializers import UserSerializer

logger = logging.getLogger(__name__)


class UserViewSet(viewsets.ModelViewSet):
    """ViewSet for user management."""
    queryset = User.objects.all()
    serializer_class = UserSerializer
    filter_backends = [filters.SearchFilter, DjangoFilterBackend, filters.OrderingFilter]
    search_fields = ['username', 'email']
    filterset_fields = {
        'role': ['exact', 'in'],
        'is_active': ['exact'],
        'is_verified': ['exact'],
        'date_joined': ['exact', 'gte', 'lte', 'date'],
        'last_login': ['exact', 'gte', 'lte', 'date', 'isnull'],
    }
    ordering_fields = ['username', 'email', 'role', 'date_joined', 'last_login', 'is_active', 'is_verified']
    ordering = ['-date_joined']  # Default ordering: newest first
    permission_classes = [IsSuperAdmin | (IsAdminOrHigher & IsSelf)]
    pagination_class = UserManagementPagination

    def get_queryset(self):
        """Filter users based on role with optimized queries."""
        try:
            user = self.request.user
            if not user.is_authenticated:
                return User.objects.none()
            # Optimize: use only() to fetch only needed fields for list views
            queryset = User.objects.only('id', 'username', 'email', 'role', 'is_active', 'date_joined', 'last_login')
            if user.role == 'User':
                return queryset.filter(id=user.id)
            return queryset
        except Exception as e:
            logger.error(f"Unexpected error in UserViewSet get_queryset: {str(e)}")
            raise

    def get_permissions(self):
        """Set permissions based on action."""
        if self.action in ['list', 'retrieve']:
            return [IsAuthenticated(), IsVerified(), IsAdminOrHigher()]
        if self.action in ['create', 'destroy', 'change_role', 'deactivate', 'activate',
                          'revoke_sessions', 'reset_password', 'resend_verification', 'bulk_operations', 'stats']:
            return [IsSuperAdmin()]
        # update and partial_update: SuperAdmin can update any, others can update own
        if self.action in ['update', 'partial_update']:
            return [IsAuthenticated(), IsVerified()]
        # statistics and active_sessions: SuperAdmin can view any, others can view own
        if self.action in ['statistics', 'active_sessions']:
            return [IsAuthenticated(), IsVerified()]
        # change_password: SuperAdmin can change any, others can change own
        if self.action == 'change_password':
            return [IsAuthenticated(), IsVerified()]
        return super().get_permissions()
    
    def get_object(self):
        """Override to allow users to access their own profile for updates."""
        obj = super().get_object()
        # Allow users to update their own profile
        if self.action in ['update', 'partial_update']:
            if self.request.user.role != 'SuperAdmin' and obj != self.request.user:
                from rest_framework.exceptions import PermissionDenied
                raise PermissionDenied("You can only update your own profile.")
        return obj

    @action(detail=True, methods=['post'])
    def deactivate(self, request, pk=None):
        """Deactivate a user account."""
        try:
            user = self.get_object()
            if user == request.user:
                return Response(
                    {"error": "Cannot deactivate your own account", "code": "self_deactivation"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            user.is_active = False
            user.save(update_fields=['is_active'])
            # Invalidate all Knox tokens for deactivated user (optimize with only())
            AuthToken.objects.filter(user=user).only('id').delete()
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
        """Activate a user account."""
        try:
            user = self.get_object()
            user.is_active = True
            user.save(update_fields=['is_active'])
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
        """Change user role (SuperAdmin only)."""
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
            user.save(update_fields=['role'])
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
    
    @action(detail=False, methods=['get'])
    def profile(self, request):
        """Get current user's profile."""
        try:
            serializer = self.get_serializer(request.user)
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Error fetching user profile: {str(e)}")
            return Response(
                {"error": "Failed to fetch profile", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def revoke_sessions(self, request, pk=None):
        """Revoke all active sessions for a user (SuperAdmin only)."""
        try:
            if request.user.role != 'SuperAdmin':
                return Response(
                    {"error": "Only SuperAdmin can revoke user sessions", "code": "permission_denied"},
                    status=status.HTTP_403_FORBIDDEN
                )
            user = self.get_object()
            # Invalidate all Knox tokens for the user
            revoked_count = AuthToken.objects.filter(user=user).count()
            AuthToken.objects.filter(user=user).delete()
            logger.info(f"All sessions revoked for user {user.username} by {request.user.username} ({revoked_count} sessions)")
            return Response(
                {"message": f"All sessions revoked successfully", "revoked_count": revoked_count},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error during session revocation: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred during session revocation.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def active_sessions(self, request, pk=None):
        """Get active sessions for a user. SuperAdmin can view any user, others can view own sessions."""
        try:
            user = self.get_object()
            # SuperAdmin can view any user, others can only view themselves
            if request.user.role != 'SuperAdmin' and user != request.user:
                return Response(
                    {"error": "You can only view your own active sessions", "code": "permission_denied"},
                    status=status.HTTP_403_FORBIDDEN
                )
            # Get all active tokens (not expired)
            active_tokens = AuthToken.objects.filter(
                user=user,
                expiry__gt=timezone.now()
            ).order_by('-created')
            
            sessions = [
                {
                    'token_id': str(token.pk) if hasattr(token, 'pk') else str(getattr(token, 'id', 'unknown')),
                    'created': token.created,
                    'expiry': token.expiry,
                    'is_expired': token.expiry <= timezone.now()
                }
                for token in active_tokens
            ]
            
            return Response({
                "user_id": str(user.id),
                "username": user.username,
                "active_sessions": sessions,
                "total_active": len(sessions)
            })
        except Exception as e:
            logger.error(f"Unexpected error fetching active sessions: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while fetching sessions.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def reset_password(self, request, pk=None):
        """Reset user password (SuperAdmin only). Generates new password and sends email."""
        try:
            if request.user.role != 'SuperAdmin':
                return Response(
                    {"error": "Only SuperAdmin can reset user passwords", "code": "permission_denied"},
                    status=status.HTTP_403_FORBIDDEN
                )
            user = self.get_object()
            if user == request.user:
                return Response(
                    {"error": "Cannot reset your own password using this endpoint. Use password reset flow.", "code": "self_password_reset"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Generate a random password
            import secrets
            import string
            alphabet = string.ascii_letters + string.digits + "!@#$%^&*"
            new_password = ''.join(secrets.choice(alphabet) for i in range(12))
            
            # Set the new password
            user.set_password(new_password)
            user.save(update_fields=['password'])
            
            # Invalidate all existing tokens (force re-login)
            AuthToken.objects.filter(user=user).delete()
            
            # Send password reset email
            from django.contrib.auth.tokens import default_token_generator
            from django.utils.http import urlsafe_base64_encode
            from django.utils.encoding import force_bytes
            from django.template.loader import render_to_string
            from django.core.mail import send_mail
            from django.conf import settings
            from django.utils.html import strip_tags
            
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            frontend_domain = getattr(settings, 'FRONTEND_DOMAIN', 'http://localhost:3000')
            reset_url = f"{frontend_domain}/password-reset-confirm/{uid}/{token}"
            
            subject = "Password Reset by Administrator"
            html_message = render_to_string('admin_password_reset_email.html', {
                'user': user,
                'reset_url': reset_url,
                'new_password': new_password,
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
            
            logger.info(f"Password reset for user {user.username} by SuperAdmin {request.user.username}")
            return Response(
                {"message": "Password reset successfully. New password sent to user's email."},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error during password reset: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred during password reset.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def resend_verification(self, request, pk=None):
        """Resend verification email for a user (SuperAdmin only)."""
        try:
            if request.user.role != 'SuperAdmin':
                return Response(
                    {"error": "Only SuperAdmin can resend verification emails", "code": "permission_denied"},
                    status=status.HTTP_403_FORBIDDEN
                )
            user = self.get_object()
            if user.is_verified:
                return Response(
                    {"error": "User is already verified", "code": "already_verified"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            # Use the user's method to send verification email
            user.send_verification_email(request)
            logger.info(f"Verification email resent for user {user.username} by SuperAdmin {request.user.username}")
            return Response(
                {"message": "Verification email resent successfully"},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error during resend verification: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while resending verification email.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['post'])
    def change_password(self, request, pk=None):
        """Change user password. Users can change their own password, SuperAdmin can change any."""
        try:
            user = self.get_object()
            # SuperAdmin can change any user's password, others can only change their own
            if request.user.role != 'SuperAdmin' and user != request.user:
                return Response(
                    {"error": "You can only change your own password", "code": "permission_denied"},
                    status=status.HTTP_403_FORBIDDEN
                )
            
            old_password = request.data.get('old_password')
            new_password = request.data.get('new_password')
            new_password2 = request.data.get('new_password2')
            
            if not new_password:
                return Response(
                    {"error": "New password is required", "code": "missing_password"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if new_password != new_password2:
                return Response(
                    {"error": "Passwords do not match", "code": "password_mismatch"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # For regular users, verify old password
            if request.user.role != 'SuperAdmin' and user == request.user:
                if not old_password:
                    return Response(
                        {"error": "Old password is required", "code": "missing_old_password"},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                if not user.check_password(old_password):
                    return Response(
                        {"error": "Invalid old password", "code": "invalid_password"},
                        status=status.HTTP_400_BAD_REQUEST
                    )
            
            # Validate new password
            from django.contrib.auth.password_validation import validate_password
            try:
                validate_password(new_password, user)
            except Exception as e:
                return Response(
                    {"error": str(e), "code": "password_validation_failed"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Set new password
            user.set_password(new_password)
            user.save(update_fields=['password'])
            
            logger.info(f"Password changed for user {user.username} by {request.user.username}")
            return Response(
                {"message": "Password changed successfully"},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error during password change: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while changing password.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """Get user management statistics (SuperAdmin only)."""
        try:
            if request.user.role != 'SuperAdmin':
                return Response(
                    {"error": "Only SuperAdmin can view user statistics", "code": "permission_denied"},
                    status=status.HTTP_403_FORBIDDEN
                )
            
            from django.db.models import Count, Q
            
            # Get all users queryset
            queryset = User.objects.all()
            
            # Apply filters if provided (for accurate stats with filters)
            search = request.query_params.get('search', '')
            role_filter = request.query_params.get('role', '')
            is_active_filter = request.query_params.get('is_active', '')
            
            if search:
                queryset = queryset.filter(
                    Q(username__icontains=search) | Q(email__icontains=search)
                )
            
            if role_filter:
                queryset = queryset.filter(role=role_filter)
            
            if is_active_filter:
                is_active_bool = is_active_filter.lower() == 'true'
                queryset = queryset.filter(is_active=is_active_bool)
            
            # Calculate statistics
            stats = queryset.aggregate(
                total=Count('id'),
                active=Count('id', filter=Q(is_active=True)),
                inactive=Count('id', filter=Q(is_active=False)),
                admins=Count('id', filter=Q(role__in=['Admin', 'SuperAdmin'])),
                regular_users=Count('id', filter=Q(role='User'))
            )
            
            return Response({
                'total': stats['total'] or 0,
                'active': stats['active'] or 0,
                'inactive': stats['inactive'] or 0,
                'admins': stats['admins'] or 0,
                'users': stats['regular_users'] or 0
            })
        except Exception as e:
            logger.error(f"Unexpected error fetching user stats: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while retrieving stats.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def statistics(self, request, pk=None):
        """Get detailed statistics for a user. SuperAdmin can view any user, Admin/User can view own stats."""
        try:
            user = self.get_object()
            # SuperAdmin can view any user, others can only view themselves
            if request.user.role != 'SuperAdmin' and user != request.user:
                return Response(
                    {"error": "You can only view your own statistics", "code": "permission_denied"},
                    status=status.HTTP_403_FORBIDDEN
                )
            from django.db.models import Count, Q, Sum
            from ..models import Task, Project, TaskReport
            
            # Task statistics
            total_tasks = Task.objects.filter(assigned_to=user).count()
            completed_tasks = Task.objects.filter(assigned_to=user, status='Completed').count()
            in_progress_tasks = Task.objects.filter(assigned_to=user, status='In Progress').count()
            todo_tasks = Task.objects.filter(assigned_to=user, status='To Do').count()
            overdue_tasks = Task.objects.filter(
                assigned_to=user,
                due_date__lt=timezone.now().date(),
                status__in=['To Do', 'In Progress']
            ).count()
            
            # Project statistics
            created_projects = Project.objects.filter(created_by=user).count()
            member_projects = Project.objects.filter(members=user).distinct().count()
            active_projects = Project.objects.filter(members=user, is_active=True).distinct().count()
            
            # Task report statistics
            total_reports = TaskReport.objects.filter(user=user).count()
            total_hours = TaskReport.objects.filter(user=user).aggregate(
                total=Sum('worked_hours')
            )['total'] or 0
            
            # Recent activity (last 7 days)
            from datetime import timedelta
            recent_tasks = Task.objects.filter(
                assigned_to=user,
                created_at__gte=timezone.now() - timedelta(days=7)
            ).count()
            
            # Login statistics
            from ..models import LoginAttempt
            total_logins = LoginAttempt.objects.filter(user=user, successful=True).count()
            failed_logins = LoginAttempt.objects.filter(user=user, successful=False).count()
            last_login_attempt = LoginAttempt.objects.filter(user=user).order_by('-timestamp').first()
            
            stats = {
                'user_id': str(user.id),
                'username': user.username,
                'email': user.email,
                'role': user.role,
                'is_active': user.is_active,
                'is_verified': user.is_verified,
                'date_joined': user.date_joined,
                'last_login': user.last_login,
                'tasks': {
                    'total': total_tasks,
                    'completed': completed_tasks,
                    'in_progress': in_progress_tasks,
                    'todo': todo_tasks,
                    'overdue': overdue_tasks,
                    'completion_rate': round((completed_tasks / total_tasks * 100) if total_tasks > 0 else 0, 2)
                },
                'projects': {
                    'created': created_projects,
                    'member_of': member_projects,
                    'active': active_projects
                },
                'reports': {
                    'total': total_reports,
                    'total_hours': float(total_hours)
                },
                'activity': {
                    'recent_tasks_7d': recent_tasks
                },
                'login': {
                    'total_successful': total_logins,
                    'total_failed': failed_logins,
                    'last_attempt': {
                        'timestamp': last_login_attempt.timestamp if last_login_attempt else None,
                        'successful': last_login_attempt.successful if last_login_attempt else None,
                        'ip_address': last_login_attempt.ip_address if last_login_attempt else None
                    }
                }
            }
            
            return Response(stats)
        except Exception as e:
            logger.error(f"Unexpected error fetching user statistics: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while fetching statistics.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=False, methods=['post'])
    def bulk_operations(self, request):
        """Perform bulk operations on users (SuperAdmin only)."""
        try:
            if request.user.role != 'SuperAdmin':
                return Response(
                    {"error": "Only SuperAdmin can perform bulk user operations", "code": "permission_denied"},
                    status=status.HTTP_403_FORBIDDEN
                )
            
            user_ids = request.data.get('user_ids', [])
            operation = request.data.get('operation')  # 'activate', 'deactivate', 'change_role'
            new_role = request.data.get('new_role')  # Required if operation is 'change_role'
            
            if not user_ids:
                return Response(
                    {"error": "user_ids is required", "code": "missing_user_ids"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if not operation:
                return Response(
                    {"error": "operation is required (activate, deactivate, or change_role)", "code": "missing_operation"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Exclude self from bulk operations
            user_ids = [uid for uid in user_ids if str(uid) != str(request.user.id)]
            
            if not user_ids:
                return Response(
                    {"error": "Cannot perform bulk operation on yourself", "code": "self_operation"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Get users
            users = User.objects.filter(id__in=user_ids)
            updated_count = 0
            
            if operation == 'activate':
                users.update(is_active=True)
                updated_count = users.count()
                logger.info(f"Bulk activated {updated_count} users by {request.user.username}")
            elif operation == 'deactivate':
                users.update(is_active=False)
                # Invalidate tokens for deactivated users
                for user in users:
                    AuthToken.objects.filter(user=user).delete()
                updated_count = users.count()
                logger.info(f"Bulk deactivated {updated_count} users by {request.user.username}")
            elif operation == 'change_role':
                if not new_role or new_role not in dict(User.ROLE_CHOICES).keys():
                    return Response(
                        {"error": "Valid new_role is required for change_role operation", "code": "invalid_role"},
                        status=status.HTTP_400_BAD_REQUEST
                    )
                users.update(role=new_role)
                updated_count = users.count()
                logger.info(f"Bulk changed role to {new_role} for {updated_count} users by {request.user.username}")
            else:
                return Response(
                    {"error": "Invalid operation. Use: activate, deactivate, or change_role", "code": "invalid_operation"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            return Response({
                "message": f"Bulk operation '{operation}' completed successfully",
                "updated_count": updated_count,
                "operation": operation
            })
        except Exception as e:
            logger.error(f"Unexpected error during bulk operation: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred during bulk operation.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

