"""
Task Management Views
Handles task CRUD operations and task status management.
"""
import logging

# Django imports
from django.conf import settings
from django.core.mail import send_mail
from django.db.models import Q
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
from ..models import Task, Epic
from ..permissions import IsAdminOrHigher, IsTaskAssigneeOrCreatorOrAdmin
from ..serializers import TaskSerializer, TaskReportSerializer

logger = logging.getLogger(__name__)


class TaskViewSet(viewsets.ModelViewSet):
    """ViewSet for task management."""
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
        """Filter tasks based on user role with optimized queries."""
        try:
            user = self.request.user
            if not user.is_authenticated:
                return Task.objects.none()
            # Add epic and sprint to select_related to avoid N+1 queries
            queryset = Task.objects.select_related(
                'project', 'assigned_to', 'created_by', 'epic', 'sprint'
            ).prefetch_related('project__members')
            if user.role == 'SuperAdmin':
                return queryset
            elif user.role == 'Admin':
                return queryset.filter(
                    Q(project__created_by=user) | Q(project__members=user)
                ).distinct()
            else:
                return queryset.filter(assigned_to=user)
        except Exception as e:
            logger.error(f"Unexpected error in TaskViewSet get_queryset: {str(e)}")
            raise

    def get_permissions(self):
        """Set permissions based on action."""
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAuthenticated(), IsVerified(), IsAdminOrHigher()]
        return super().get_permissions()

    def perform_create(self, serializer):
        """Create task and send notification."""
        try:
            task = serializer.save(created_by=self.request.user)
            self._send_task_notification(task)
        except Exception as e:
            logger.error(f"Unexpected error during task creation: {str(e)}")
            raise ValidationError("Failed to create task.")

    def perform_update(self, serializer):
        """Update task and send notification if assignee changed."""
        try:
            old_task = self.get_object()
            new_assigned_to = serializer.validated_data.get('assigned_to')
            old_assigned_to = old_task.assigned_to
            
            task = serializer.save()
            
            # Send notification if assignee changed and new assignee is different
            if new_assigned_to and new_assigned_to != old_assigned_to:
                self._send_task_notification(task)
        except Exception as e:
            logger.error(f"Unexpected error during task update: {str(e)}")
            raise ValidationError("Failed to update task.")

    @action(detail=True, methods=['post'])
    def change_status(self, request, pk=None):
        """Change task status. Allows assignee, creator, or Admin+ to change status."""
        try:
            task = self.get_object()
            
            # Check permission: assignee, creator, or Admin+
            if (task.assigned_to != request.user and 
                task.created_by != request.user and 
                request.user.role not in ['Admin', 'SuperAdmin']):
                return Response(
                    {"error": "You don't have permission to change this task's status", "code": "permission_denied"},
                    status=status.HTTP_403_FORBIDDEN
                )
            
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
            update_fields = ['status']
            if new_status == 'Completed':
                task.completed_date = timezone.now().date()
                update_fields.append('completed_date')
            elif new_status != 'Completed' and task.completed_date:
                task.completed_date = None
                update_fields.append('completed_date')
            task.save(update_fields=update_fields)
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
        """Get all reports for a task."""
        try:
            task = self.get_object()
            # Optimize query with select_related
            reports = task.reports.select_related('user', 'task').all()
            serializer = TaskReportSerializer(reports, many=True)
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Unexpected error during task reports retrieval: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while retrieving reports.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def remove_from_sprint(self, request, pk=None):
        """Remove task from its current sprint."""
        try:
            task = self.get_object()
            
            if not task.sprint:
                return Response(
                    {"error": "Task is not in any sprint", "code": "not_in_sprint"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            sprint_name = task.sprint.name
            task.sprint = None
            task.save(update_fields=['sprint'])
            
            logger.info(f"Task {task.title} removed from sprint {sprint_name} by {request.user.username}")
            return Response(
                {"message": "Task removed from sprint successfully"},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error removing task from sprint: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while removing task from sprint.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def remove_from_epic(self, request, pk=None):
        """Remove task from its current epic."""
        try:
            task = self.get_object()
            
            if not task.epic:
                return Response(
                    {"error": "Task is not in any epic", "code": "not_in_epic"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            epic_title = task.epic.title
            task.epic = None
            task.save(update_fields=['epic'])
            
            logger.info(f"Task {task.title} removed from epic {epic_title} by {request.user.username}")
            return Response(
                {"message": "Task removed from epic successfully"},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error removing task from epic: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while removing task from epic.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def add_to_epic(self, request, pk=None):
        """Add task to an epic."""
        try:
            task = self.get_object()
            epic_id = request.data.get('epic_id')
            
            if not epic_id:
                return Response(
                    {"error": "epic_id is required", "code": "missing_epic_id"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            try:
                # Optimize: only fetch needed fields
                epic = Epic.objects.only('id', 'project_id', 'title').get(id=epic_id)
            except Epic.DoesNotExist:
                return Response(
                    {"error": "Epic not found", "code": "epic_not_found"},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Verify epic belongs to same project
            if epic.project != task.project:
                return Response(
                    {"error": "Epic must belong to the same project as the task", "code": "invalid_project"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            task.epic = epic
            task.save(update_fields=['epic'])
            
            logger.info(f"Task {task.title} added to epic {epic.title} by {request.user.username}")
            return Response(
                {"message": "Task added to epic successfully", "epic_id": str(epic.id)},
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error adding task to epic: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while adding task to epic.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    def _send_task_notification(self, task):
        """Send email notification for task assignment."""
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

