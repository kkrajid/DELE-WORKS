"""
Sprint Management Views
Handles Sprint CRUD operations with Agile/Scrum features.
"""
import logging
from datetime import timedelta

# Django imports
from django.utils import timezone

# Django REST Framework imports
from rest_framework import viewsets, status, filters
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

# Third-party imports
from django_filters.rest_framework import DjangoFilterBackend

# Local imports
from .pagination import StandardResultsSetPagination
from ..models import Sprint, Task
from ..permissions import IsVerified, IsAdminOrHigher
from ..serializers import SprintSerializer, TaskSerializer

logger = logging.getLogger(__name__)


class SprintViewSet(viewsets.ModelViewSet):
    """ViewSet for Sprint CRUD operations with Agile/Scrum features."""
    serializer_class = SprintSerializer
    permission_classes = [IsAuthenticated, IsVerified, IsAdminOrHigher]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = {
        'project': ['exact'],
        'status': ['exact'],
        'created_by': ['exact'],
    }
    search_fields = ['name', 'goal']
    ordering_fields = ['created_at', 'start_date', 'end_date']
    ordering = ['-start_date']
    
    def get_queryset(self):
        """Filter sprints based on user role and project membership with optimized queries."""
        from django.db.models import Count
        user = self.request.user
        if not user.is_authenticated:
            return Sprint.objects.none()
        # Optimize with select_related, prefetch_related, and annotations
        queryset = Sprint.objects.select_related('project', 'created_by').prefetch_related('tasks').annotate(
            tasks_count=Count('tasks', distinct=True)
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
    
    @action(detail=True, methods=['post'])
    def start_sprint(self, request, pk=None):
        """Start a sprint (change status to active)."""
        try:
            sprint = self.get_object()
            
            # Validate sprint dates are in the past or today
            if sprint.start_date > timezone.now().date():
                return Response(
                    {"error": "Cannot start a sprint before its start date", "code": "sprint_not_started"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Check if there's already an active sprint for this project
            active_sprints = Sprint.objects.filter(
                project=sprint.project,
                status='active'
            ).exclude(id=sprint.id)
            
            if active_sprints.exists():
                return Response(
                    {"error": "There is already an active sprint for this project", "code": "active_sprint_exists"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Cannot start a completed sprint
            if sprint.status == 'completed':
                return Response(
                    {"error": "Cannot start a completed sprint", "code": "sprint_completed"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            sprint.status = 'active'
            sprint.save(update_fields=['status'])
            
            serializer = self.get_serializer(sprint)
            return Response({
                "message": "Sprint started successfully",
                "sprint": serializer.data
            })
        except Exception as e:
            logger.error(f"Error starting sprint: {str(e)}")
            return Response(
                {"error": "Failed to start sprint", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def complete_sprint(self, request, pk=None):
        """Complete a sprint (change status to completed)."""
        try:
            sprint = self.get_object()
            
            # Can only complete active sprints
            if sprint.status != 'active':
                return Response(
                    {"error": "Can only complete active sprints", "code": "sprint_not_active"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            sprint.status = 'completed'
            sprint.save(update_fields=['status'])
            
            # Move incomplete tasks back to backlog (remove from sprint) - optimized bulk update
            incomplete_tasks = sprint.tasks.exclude(status='Completed').only('id')
            incomplete_count = incomplete_tasks.count()
            incomplete_tasks.update(sprint=None)
            
            serializer = self.get_serializer(sprint)
            return Response({
                "message": "Sprint completed successfully",
                "sprint": serializer.data,
                "incomplete_tasks_moved": incomplete_count
            })
        except Exception as e:
            logger.error(f"Error completing sprint: {str(e)}")
            return Response(
                {"error": "Failed to complete sprint", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def add_task(self, request, pk=None):
        """Add a task to this sprint."""
        try:
            sprint = self.get_object()
            task_id = request.data.get('task_id')
            
            if not task_id:
                return Response(
                    {"error": "task_id is required", "code": "missing_field"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            try:
                # Optimize: only fetch needed fields
                task = Task.objects.only('id', 'project_id', 'sprint_id', 'title', 'status').get(id=task_id)
            except Task.DoesNotExist:
                return Response(
                    {"error": "Task not found", "code": "not_found"},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Verify task belongs to same project
            if task.project != sprint.project:
                return Response(
                    {"error": "Task must belong to the same project as the sprint", "code": "invalid_project"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            # Verify task is not already in another active sprint
            if task.sprint and task.sprint.status == 'active' and task.sprint != sprint:
                return Response(
                    {"error": "Task is already in an active sprint", "code": "task_in_active_sprint"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            task.sprint = sprint
            task.save(update_fields=['sprint'])
            
            return Response({
                "message": "Task added to sprint successfully",
                "task_id": str(task.id)
            })
        except Exception as e:
            logger.error(f"Error adding task to sprint: {str(e)}")
            return Response(
                {"error": "Failed to add task to sprint", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['get'])
    def tasks(self, request, pk=None):
        """Get all tasks in this sprint."""
        try:
            sprint = self.get_object()
            # Use prefetch_related if already loaded, otherwise optimize query
            if hasattr(sprint, '_prefetched_objects_cache') and 'tasks' in sprint._prefetched_objects_cache:
                tasks = sprint.tasks.all()
            else:
                tasks = sprint.tasks.select_related('project', 'assigned_to', 'created_by', 'epic').all()
            serializer = TaskSerializer(tasks, many=True)
            return Response(serializer.data)
        except Exception as e:
            logger.error(f"Error fetching sprint tasks: {str(e)}")
            return Response(
                {"error": "Failed to fetch sprint tasks", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['post'])
    def remove_task(self, request, pk=None):
        """Remove a task from this sprint."""
        try:
            sprint = self.get_object()
            task_id = request.data.get('task_id')
            
            if not task_id:
                return Response(
                    {"error": "task_id is required", "code": "missing_field"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            try:
                # Optimize: only fetch needed fields
                task = Task.objects.only('id', 'project_id', 'sprint_id', 'title', 'status').get(id=task_id)
            except Task.DoesNotExist:
                return Response(
                    {"error": "Task not found", "code": "not_found"},
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Verify task is in this sprint
            if task.sprint != sprint:
                return Response(
                    {"error": "Task is not in this sprint", "code": "task_not_in_sprint"},
                    status=status.HTTP_400_BAD_REQUEST
                )
            
            task.sprint = None
            task.save(update_fields=['sprint'])
            
            return Response({
                "message": "Task removed from sprint successfully",
                "task_id": str(task.id)
            })
        except Exception as e:
            logger.error(f"Error removing task from sprint: {str(e)}")
            return Response(
                {"error": "Failed to remove task from sprint", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['get'])
    def stats(self, request, pk=None):
        """Get sprint statistics with optimized query and caching."""
        try:
            from django.core.cache import cache
            from django.db.models import Count, Q
            
            sprint = self.get_object()
            cache_key = f"sprint_stats_{sprint.id}"
            cached_stats = cache.get(cache_key)
            
            if cached_stats:
                return Response(cached_stats)
            
            # Use single aggregation query instead of multiple queries
            task_stats = sprint.tasks.aggregate(
                total=Count('id'),
                completed=Count('id', filter=Q(status='Completed')),
                in_progress=Count('id', filter=Q(status='In Progress')),
                todo=Count('id', filter=Q(status='To Do')),
                blocked=Count('id', filter=Q(status='Blocked'))
            )
            
            total_tasks = task_stats['total']
            stats_data = {
                "sprint_id": str(sprint.id),
                "sprint_name": sprint.name,
                "status": sprint.status,
                "total_tasks": total_tasks,
                "completed_tasks": task_stats['completed'],
                "in_progress_tasks": task_stats['in_progress'],
                "todo_tasks": task_stats['todo'],
                "blocked_tasks": task_stats['blocked'],
                "total_points": sprint.total_points,
                "completed_points": sprint.completed_points,
                "remaining_points": sprint.total_points - sprint.completed_points,
                "velocity": sprint.velocity,
                "completion_percentage": round((task_stats['completed'] / total_tasks * 100) if total_tasks > 0 else 0, 2)
            }
            
            # Cache for 2 minutes
            cache.set(cache_key, stats_data, timeout=120)
            return Response(stats_data)
        except Exception as e:
            logger.error(f"Error fetching sprint stats: {str(e)}")
            return Response(
                {"error": "Failed to fetch sprint stats", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
    
    @action(detail=True, methods=['get'])
    def burndown(self, request, pk=None):
        """Get burndown chart data for this sprint."""
        try:
            sprint = self.get_object()
            
            # Calculate days in sprint
            days_total = (sprint.end_date - sprint.start_date).days + 1
            days_elapsed = (timezone.now().date() - sprint.start_date).days + 1
            
            # Get total and remaining story points
            total_points = sprint.total_points
            completed_points = sprint.completed_points
            remaining_points = total_points - completed_points
            
            # Calculate ideal burndown
            ideal_burndown = []
            for day in range(days_total + 1):
                ideal_remaining = total_points - (total_points * day / days_total)
                ideal_burndown.append({
                    "day": day,
                    "points": round(ideal_remaining, 1)
                })
            
            return Response({
                "sprint_name": sprint.name,
                "total_points": total_points,
                "completed_points": completed_points,
                "remaining_points": remaining_points,
                "days_total": days_total,
                "days_elapsed": min(days_elapsed, days_total),
                "ideal_burndown": ideal_burndown,
                "actual_remaining": remaining_points
            })
        except Exception as e:
            logger.error(f"Error generating burndown data: {str(e)}")
            return Response(
                {"error": "Failed to generate burndown data", "code": "server_error"},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

