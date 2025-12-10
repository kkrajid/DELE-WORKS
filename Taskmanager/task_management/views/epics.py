"""
Epic Management Views
Handles Epic CRUD operations and task management within epics.
"""
import logging

# Django REST Framework imports
from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

# Third-party imports
from django_filters.rest_framework import DjangoFilterBackend

# Local imports
from .pagination import StandardResultsSetPagination
from ..models import Epic, Task
from ..permissions import IsVerified, IsAdminOrHigher
from ..serializers import EpicSerializer, TaskSerializer

logger = logging.getLogger(__name__)


class EpicViewSet(viewsets.ModelViewSet):
    """ViewSet for Epic CRUD operations."""
    serializer_class = EpicSerializer
    permission_classes = [IsAuthenticated, IsVerified, IsAdminOrHigher]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = {
        'project': ['exact'],
        'status': ['exact'],
        'created_by': ['exact'],
    }
    search_fields = ['title', 'description']
    ordering_fields = ['created_at', 'start_date', 'end_date']
    ordering = ['-created_at']
    
    def get_queryset(self):
        """Filter epics based on user role and project membership with optimized queries."""
        from django.db.models import Count, Q
        user = self.request.user
        if not user.is_authenticated:
            return Epic.objects.none()
        # Optimize with select_related, prefetch_related, and annotations
        queryset = Epic.objects.select_related('project', 'created_by').prefetch_related('tasks').annotate(
            tasks_count=Count('tasks', distinct=True),
            completed_tasks=Count('tasks', filter=Q(tasks__status='Completed'), distinct=True)
        )
        if user.role == 'SuperAdmin':
            return queryset
        elif user.role == 'Admin':
            return queryset
        else:
            return queryset.filter(project__members=user)
    
    def perform_create(self, serializer):
        """Set created_by to current user."""
        serializer.save(created_by=self.request.user)
    
    @action(detail=True, methods=['get'])
    def tasks(self, request, pk=None):
        """Get all tasks for this epic."""
        try:
            epic = self.get_object()
            # Use prefetch_related if already loaded, otherwise optimize query
            if hasattr(epic, '_prefetched_objects_cache') and 'tasks' in epic._prefetched_objects_cache:
                tasks = epic.tasks.all()
            else:
                tasks = epic.tasks.select_related('project', 'assigned_to', 'created_by', 'sprint').all()
            serializer = TaskSerializer(tasks, many=True)
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Error fetching epic tasks: {str(e)}")
            return Response(
                {"error": "Failed to fetch epic tasks", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def add_task(self, request, pk=None):
        """Add a task to this epic."""
        try:
            epic = self.get_object()
            task_id = request.data.get('task_id')
            
            if not task_id:
                return Response(
                    {"error": "task_id is required", "code": "missing_field"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            try:
                # Optimize: only fetch needed fields
                task = Task.objects.only('id', 'project_id', 'epic_id', 'title').get(id=task_id)
            except Task.DoesNotExist:
                return Response(
                    {"error": "Task not found", "code": "not_found"},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Verify task belongs to same project
            if task.project != epic.project:
                return Response(
                    {"error": "Task must belong to the same project as the epic", "code": "invalid_project"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            task.epic = epic
            task.save(update_fields=['epic'])
            
            return Response({
                "message": "Task added to epic successfully",
                "task_id": str(task.id)
            })
        except Exception as e:
            logger.error(f"Error adding task to epic: {str(e)}")
            return Response(
                {"error": "Failed to add task to epic", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def remove_task(self, request, pk=None):
        """Remove a task from this epic."""
        try:
            epic = self.get_object()
            task_id = request.data.get('task_id')
            
            if not task_id:
                return Response(
                    {"error": "task_id is required", "code": "missing_field"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            try:
                # Optimize: only fetch needed fields
                task = Task.objects.only('id', 'project_id', 'epic_id', 'title').get(id=task_id)
            except Task.DoesNotExist:
                return Response(
                    {"error": "Task not found", "code": "not_found"},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Verify task is in this epic
            if task.epic != epic:
                return Response(
                    {"error": "Task is not in this epic", "code": "task_not_in_epic"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            task.epic = None
            task.save(update_fields=['epic'])
            
            return Response({
                "message": "Task removed from epic successfully",
                "task_id": str(task.id)
            })
        except Exception as e:
            logger.error(f"Error removing task from epic: {str(e)}")
            return Response(
                {"error": "Failed to remove task from epic", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def change_status(self, request, pk=None):
        """Change epic status."""
        try:
            epic = self.get_object()
            new_status = request.data.get('status')
            
            if not new_status:
                return Response(
                    {"error": "Status is required", "code": "missing_status"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            if new_status not in dict(Epic.STATUS_CHOICES).keys():
                return Response(
                    {"error": "Invalid status", "code": "invalid_status"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            epic.status = new_status
            epic.save(update_fields=['status'])
            
            logger.info(f"Epic {epic.title} status changed to {new_status} by {request.user.username}")
            return Response(
                EpicSerializer(epic).data,
                status=status.HTTP_200_OK
            )
        except Exception as e:
            logger.error(f"Unexpected error during epic status change: {str(e)}")
            return Response(
                {"error": "An unexpected error occurred while changing epic status.", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['get'])
    def stats(self, request, pk=None):
        """Get epic statistics with optimized query and caching."""
        try:
            from django.core.cache import cache
            from django.db.models import Count, Q
            
            epic = self.get_object()
            cache_key = f"epic_stats_{epic.id}"
            cached_stats = cache.get(cache_key)
            
            if cached_stats:
                return Response(cached_stats)
            
            # Use single aggregation query instead of multiple queries
            task_stats = epic.tasks.aggregate(
                total=Count('id'),
                completed=Count('id', filter=Q(status='Completed')),
                in_progress=Count('id', filter=Q(status='In Progress')),
                todo=Count('id', filter=Q(status='To Do')),
                blocked=Count('id', filter=Q(status='Blocked'))
            )
            
            total_tasks = task_stats['total']
            stats_data = {
                "epic_id": str(epic.id),
                "epic_title": epic.title,
                "status": epic.status,
                "progress": epic.progress,
                "total_tasks": total_tasks,
                "completed_tasks": task_stats['completed'],
                "in_progress_tasks": task_stats['in_progress'],
                "todo_tasks": task_stats['todo'],
                "blocked_tasks": task_stats['blocked'],
                "completion_percentage": round((task_stats['completed'] / total_tasks * 100) if total_tasks > 0 else 0, 2)
            }
            
            # Cache for 2 minutes
            cache.set(cache_key, stats_data, timeout=120)
            return Response(stats_data)
        except Exception as e:
            logger.error(f"Error fetching epic stats: {str(e)}")
            return Response(
                {"error": "Failed to fetch epic stats", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

