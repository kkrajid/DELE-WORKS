"""
Project Management Views
Handles project CRUD operations and project member management.
"""
import logging

# Django imports
from django.conf import settings
from django.core.mail import send_mail
from django.db.models import Q, Count, Sum
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.html import strip_tags

# Django REST Framework imports
from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from ..permissions import IsVerified
from rest_framework.response import Response

# Third-party imports
from django_filters.rest_framework import DjangoFilterBackend

# Local imports
from .pagination import StandardResultsSetPagination
from ..models import Project, Task, TaskReport, User, Epic, Sprint
from ..permissions import IsAdminOrHigher, IsProjectMemberOrAdmin
from ..serializers import ProjectSerializer, UserSerializer, EpicSerializer, SprintSerializer

logger = logging.getLogger(__name__)


class ProjectViewSet(viewsets.ModelViewSet):
    """ViewSet for project management."""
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
        """Filter projects based on user role with optimized queries."""
        try:
            user = self.request.user
            if not user.is_authenticated:
                return Project.objects.none()
            queryset = Project.objects.select_related('created_by').prefetch_related('members').annotate(
                member_count=Count('members', distinct=True),
                task_count=Count('tasks', distinct=True)
            ).order_by('-created_at')
            if user.role == 'SuperAdmin':
                return queryset
            elif user.role == 'Admin':
                return queryset.filter(Q(created_by=user) | Q(members=user)).distinct()
            else:
                return queryset.filter(members=user)
        except Exception as e:
            logger.error(f"Unexpected error in ProjectViewSet get_queryset: {str(e)}")
            raise

    def get_permissions(self):
        """Set permissions based on action."""
        if self.action in ['create', 'update', 'partial_update', 'destroy', 'add_member', 'remove_member', 'archive', 'activate']:
            return [IsAuthenticated(), IsVerified(), IsAdminOrHigher()]
        if self.action in ['member_statistics', 'health']:
            return [IsAuthenticated(), IsVerified(), IsAdminOrHigher()]
        return [IsAuthenticated(), IsVerified(), IsProjectMemberOrAdmin()]

    def perform_create(self, serializer):
        """Create project and send notifications."""
        try:
            members = serializer.validated_data.pop('members', [])
            project = serializer.save(created_by=self.request.user)
            project.members.set(members)
            # Ensure creator is always a member
            if self.request.user not in project.members.all():
                project.members.add(self.request.user)
            
            # Send notifications to all members except creator
            notification_members = [m for m in members if m != self.request.user]
            if notification_members:
                self._send_project_notification(project, notification_members, 'created')
        except Exception as e:
            logger.error(f"Unexpected error during project creation: {str(e)}")
            raise ValidationError("Failed to create project.")
    
    def perform_destroy(self, instance):
        """Handle project deletion with proper cleanup."""
        try:
            # Log deletion for audit
            logger.info(f"Project {instance.name} deleted by {self.request.user.username}")
            # Django will handle CASCADE deletes for related objects (tasks, epics, sprints)
            super().perform_destroy(instance)
        except Exception as e:
            logger.error(f"Unexpected error during project deletion: {str(e)}")
            raise ValidationError("Failed to delete project.")

    @action(detail=True, methods=['post'])
    def add_member(self, request, pk=None):
        """Add a member to the project."""
        try:
            project = self.get_object()
            user_id = request.data.get('user_id')
            if not user_id:
                return Response(
                    {"error": "user_id is required", "code": "missing_user_id"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            # Optimize: only fetch needed fields
            user = User.objects.only('id', 'username', 'email', 'is_active', 'is_verified').get(id=user_id)
            
            # Validate user is active
            if not user.is_active:
                return Response(
                    {"error": "Cannot add inactive user to project", "code": "user_inactive"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Validate user is verified
            if not user.is_verified:
                return Response(
                    {"error": "Cannot add unverified user to project", "code": "user_unverified"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if project.members.filter(id=user_id).exists():
                return Response(
                    {"error": "User is already a member", "code": "already_member"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            project.members.add(user)
            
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

    @action(detail=True, methods=['post'])
    def remove_member(self, request, pk=None):
        """Remove a member from the project."""
        try:
            project = self.get_object()
            user_id = request.data.get('user_id')
            if not user_id:
                return Response(
                    {"error": "user_id is required", "code": "missing_user_id"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            # Optimize: only fetch needed fields
            user = User.objects.only('id', 'username', 'email', 'is_active', 'is_verified').get(id=user_id)
            if not project.members.filter(id=user_id).exists():
                return Response(
                    {"error": "User is not a member", "code": "not_member"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Prevent removing project creator (unless SuperAdmin)
            if user == project.created_by and request.user.role != 'SuperAdmin':
                return Response(
                    {"error": "Cannot remove project creator from project", "code": "cannot_remove_creator"},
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
    def members(self, request, pk=None):
        """Get all members of the project."""
        try:
            project = self.get_object()
            # Use prefetch_related if already loaded, otherwise optimize query
            if hasattr(project, '_prefetched_objects_cache') and 'members' in project._prefetched_objects_cache:
                members = project.members.all()
            else:
                members = project.members.select_related().all()
            serializer = UserSerializer(members, many=True)
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Error fetching project members: {str(e)}")
            return Response(
                {"error": "Error fetching members", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def stats(self, request, pk=None):
        """Get project statistics with caching."""
        try:
            project = self.get_object()
            from django.core.cache import cache
            
            # Cache key for project stats
            cache_key = f"project_stats_{project.id}"
            cached_stats = cache.get(cache_key)
            
            if cached_stats:
                return Response(cached_stats)
            
            # Optimize queries with single aggregation
            task_stats = Task.objects.filter(project=project).aggregate(
                total=Count('id'),
                overdue=Count('id', filter=Q(
                    due_date__lt=timezone.now().date(),
                    status__in=['To Do', 'In Progress']
                ))
            )
            
            task_status = Task.objects.filter(project=project).values('status').annotate(
                count=Count('status')
            )
            
            total_hours = TaskReport.objects.filter(task__project=project).aggregate(
                total=Sum('worked_hours')
            )['total'] or 0
            
            # Use annotated member_count if available
            member_count = getattr(project, 'member_count', None)
            if member_count is None:
                member_count = project.members.count()
            
            stats_data = {
                'task_status': list(task_status),
                'overdue_tasks': task_stats['overdue'],
                'total_hours': total_hours,
                'member_count': member_count,
            }
            
            # Cache for 2 minutes
            cache.set(cache_key, stats_data, timeout=120)
            return Response(stats_data)
        except Exception as e:
            logger.error(f"Unexpected error during project stats: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while retrieving stats.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['get'])
    def epics(self, request, pk=None):
        """Get all epics for this project."""
        try:
            project = self.get_object()
            # Optimize query with select_related and annotations
            epics = Epic.objects.filter(project=project).select_related(
                'project', 'created_by'
            ).prefetch_related('tasks').annotate(
                tasks_count=Count('tasks', distinct=True),
                completed_tasks=Count('tasks', filter=Q(tasks__status='Completed'), distinct=True)
            )
            serializer = EpicSerializer(epics, many=True)
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Error fetching project epics: {str(e)}")
            return Response(
                {"error": "Error fetching epics", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['get'])
    def sprints(self, request, pk=None):
        """Get all sprints for this project."""
        try:
            project = self.get_object()
            # Optimize query with select_related and annotations
            sprints = Sprint.objects.filter(project=project).select_related(
                'project', 'created_by'
            ).prefetch_related('tasks').annotate(
                tasks_count=Count('tasks', distinct=True)
            )
            serializer = SprintSerializer(sprints, many=True)
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Error fetching project sprints: {str(e)}")
            return Response(
                {"error": "Error fetching sprints", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def archive(self, request, pk=None):
        """Archive a project (set is_active to False)."""
        try:
            project = self.get_object()
            project.is_active = False
            project.save(update_fields=['is_active'])
            logger.info(f"Project {project.name} archived by {request.user.username}")
            return Response(
                {"message": "Project archived successfully"},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error during project archive: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while archiving project.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def activate(self, request, pk=None):
        """Activate a project (set is_active to True)."""
        try:
            project = self.get_object()
            project.is_active = True
            project.save(update_fields=['is_active'])
            logger.info(f"Project {project.name} activated by {request.user.username}")
            return Response(
                {"message": "Project activated successfully"},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error during project activation: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while activating project.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def member_statistics(self, request, pk=None):
        """Get statistics for all project members (Admin+ only)."""
        try:
            project = self.get_object()
            from django.db.models import Count, Q, Sum
            from ..models import Task, TaskReport
            
            # Get all project members
            members = project.members.all()
            member_stats = []
            
            for member in members:
                # Task statistics for this member in this project
                member_tasks = Task.objects.filter(project=project, assigned_to=member)
                task_stats = member_tasks.aggregate(
                    total=Count('id'),
                    completed=Count('id', filter=Q(status='Completed')),
                    in_progress=Count('id', filter=Q(status='In Progress')),
                    overdue=Count('id', filter=Q(
                        due_date__lt=timezone.now().date(),
                        status__in=['To Do', 'In Progress']
                    ))
                )
                
                # Task report statistics
                total_hours = TaskReport.objects.filter(
                    task__project=project,
                    user=member
                ).aggregate(total=Sum('worked_hours'))['total'] or 0
                
                member_stats.append({
                    'user_id': str(member.id),
                    'username': member.username,
                    'email': member.email,
                    'role': member.role,
                    'tasks': {
                        'total': task_stats['total'],
                        'completed': task_stats['completed'],
                        'in_progress': task_stats['in_progress'],
                        'overdue': task_stats['overdue'],
                        'completion_rate': round((task_stats['completed'] / task_stats['total'] * 100) if task_stats['total'] > 0 else 0, 2)
                    },
                    'total_hours_worked': float(total_hours),
                    'is_active': member.is_active
                })
            
            return Response({
                'project_id': str(project.id),
                'project_name': project.name,
                'member_count': len(member_stats),
                'member_statistics': member_stats
            })
        except Exception as e:
            logger.error(f"Error fetching project member statistics: {str(e)}")
            return Response(
                {"error": "Failed to fetch member statistics", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    @action(detail=True, methods=['get'])
    def health(self, request, pk=None):
        """Get project health metrics (Admin+ only)."""
        try:
            project = self.get_object()
            from django.db.models import Count, Q
            from ..models import Task
            
            today = timezone.now().date()
            
            # Calculate health score based on multiple factors
            tasks = Task.objects.filter(project=project)
            total_tasks = tasks.count()
            
            if total_tasks == 0:
                health_score = 100  # No tasks = perfect health
            else:
                completed = tasks.filter(status='Completed').count()
                overdue = tasks.filter(
                    due_date__lt=today,
                    status__in=['To Do', 'In Progress']
                ).count()
                high_priority_overdue = tasks.filter(
                    due_date__lt=today,
                    status__in=['To Do', 'In Progress'],
                    priority__gte=3
                ).count()
                
                # Calculate health score (0-100)
                completion_rate = (completed / total_tasks) * 100
                overdue_penalty = (overdue / total_tasks) * 30
                high_priority_penalty = (high_priority_overdue / total_tasks) * 50
                
                health_score = max(0, min(100, completion_rate - overdue_penalty - high_priority_penalty))
            
            # Project timeline health
            days_remaining = None
            if project.end_date:
                days_remaining = (project.end_date - today).days
                timeline_health = 'on_track' if days_remaining > 0 else 'overdue'
            else:
                timeline_health = 'no_deadline'
            
            # Member activity
            active_members = project.members.filter(is_active=True).count()
            total_members = project.members.count()
            
            health_data = {
                'project_id': str(project.id),
                'project_name': project.name,
                'health_score': round(health_score, 1),
                'health_status': (
                    'excellent' if health_score >= 80 else
                    'good' if health_score >= 60 else
                    'fair' if health_score >= 40 else
                    'poor'
                ),
                'metrics': {
                    'total_tasks': total_tasks,
                    'completed_tasks': tasks.filter(status='Completed').count(),
                    'overdue_tasks': tasks.filter(
                        due_date__lt=today,
                        status__in=['To Do', 'In Progress']
                    ).count(),
                    'high_priority_overdue': tasks.filter(
                        due_date__lt=today,
                        status__in=['To Do', 'In Progress'],
                        priority__gte=3
                    ).count(),
                    'completion_rate': round((tasks.filter(status='Completed').count() / total_tasks * 100) if total_tasks > 0 else 0, 2)
                },
                'timeline': {
                    'start_date': project.start_date,
                    'end_date': project.end_date,
                    'days_remaining': days_remaining,
                    'status': timeline_health
                },
                'team': {
                    'total_members': total_members,
                    'active_members': active_members,
                    'member_activity_rate': round((active_members / total_members * 100) if total_members > 0 else 0, 2)
                }
            }
            
            return Response(health_data)
        except Exception as e:
            logger.error(f"Error fetching project health: {str(e)}")
            return Response(
                {"error": "Failed to fetch project health metrics", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def _send_project_notification(self, project, users, notification_type):
        """Send email notification to project members."""
        try:
            frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:3000')
            project_url = f"{frontend_url}/projects/{project.id}"
            
            for user in users:
                if user == project.created_by and notification_type == 'created':
                    continue
                    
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

