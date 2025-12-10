"""
Task Report Views
Handles task report CRUD operations and reporting summaries.
"""
import logging
from datetime import timedelta

# Django imports
from django.db.models import Q, Sum, Count
from django.utils import timezone

# Django REST Framework imports
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from ..permissions import IsVerified
from rest_framework.response import Response

# Third-party imports
from django_filters.rest_framework import DjangoFilterBackend

# Local imports
from .pagination import StandardResultsSetPagination
from ..models import TaskReport, Project
from ..permissions import IsReportOwnerOrAdmin
from ..serializers import TaskReportSerializer

logger = logging.getLogger(__name__)


class TaskReportViewSet(viewsets.ModelViewSet):
    """ViewSet for task report management."""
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
        """Filter reports based on user role with optimized queries."""
        try:
            user = self.request.user
            if not user.is_authenticated:
                return TaskReport.objects.none()
            # Optimize with select_related for nested relationships
            queryset = TaskReport.objects.select_related('task', 'user', 'task__project', 'task__assigned_to')
            if user.role == 'SuperAdmin':
                return queryset
            elif user.role == 'Admin':
                # Prefetch project members to avoid N+1
                return queryset.filter(task__project__in=Project.objects.filter(
                    Q(created_by=user) | Q(members=user)
                ).distinct())
            else:
                return queryset.filter(user=user)
        except Exception as e:
            logger.error(f"Unexpected error in TaskReportViewSet get_queryset: {str(e)}")
            raise

    def perform_create(self, serializer):
        """Create task report."""
        try:
            serializer.save(user=self.request.user)
        except Exception as e:
            logger.error(f"Unexpected error during task report creation: {str(e)}")
            raise ValidationError("Failed to create task report.")

    @action(detail=False, methods=['get'])
    def summary(self, request):
        """Get task report summary with caching."""
        try:
            from django.core.cache import cache
            
            date_from = request.query_params.get('from', 
                (timezone.now() - timedelta(days=30)).date().isoformat())
            date_to = request.query_params.get('to', timezone.now().date().isoformat())
            
            # Cache key based on user, date range, and role
            user = request.user
            cache_key = f"report_summary_{user.id}_{user.role}_{date_from}_{date_to}"
            cached_summary = cache.get(cache_key)
            
            if cached_summary:
                return Response(cached_summary)
            
            reports = self.get_queryset().filter(
                report_date__gte=date_from,
                report_date__lte=date_to
            )
            
            # Optimize with single query using values and annotate
            daily_summary = reports.values('report_date').annotate(
                total_hours=Sum('worked_hours'),
                task_count=Count('task', distinct=True)
            ).order_by('report_date')
            
            project_summary = reports.values('task__project__name').annotate(
                total_hours=Sum('worked_hours'),
                task_count=Count('task', distinct=True)
            ).order_by('-total_hours')
            
            total_hours = reports.aggregate(total=Sum('worked_hours'))['total'] or 0
            
            summary_data = {
                'daily_summary': list(daily_summary),
                'project_summary': list(project_summary),
                'total_hours': total_hours,
                'from_date': date_from,
                'to_date': date_to,
            }
            
            # Cache for 5 minutes
            cache.set(cache_key, summary_data, timeout=300)
            return Response(summary_data)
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

