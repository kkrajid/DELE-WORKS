"""
Login Attempt Views
Handles login attempt viewing and filtering (SuperAdmin only).
"""
import logging

# Django REST Framework imports
from rest_framework import viewsets, filters

# Third-party imports
from django_filters.rest_framework import DjangoFilterBackend

# Local imports
from .pagination import StandardResultsSetPagination
from ..models import LoginAttempt
from ..permissions import IsSuperAdmin
from ..serializers import LoginAttemptSerializer

logger = logging.getLogger(__name__)


class LoginAttemptViewSet(viewsets.ReadOnlyModelViewSet):
    """ViewSet for viewing login attempts (SuperAdmin only)."""
    serializer_class = LoginAttemptSerializer
    permission_classes = [IsSuperAdmin]
    pagination_class = StandardResultsSetPagination
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = {
        'user__username': ['exact', 'icontains'],
        'user__email': ['exact', 'icontains'],
        'ip_address': ['exact', 'icontains'],
        'successful': ['exact'],
        'timestamp': ['exact', 'gte', 'lte', 'date'],
    }
    search_fields = ['user__username', 'user__email', 'ip_address', 'user_agent']
    ordering_fields = ['timestamp', 'user__username', 'ip_address', 'successful']
    ordering = ['-timestamp']  # Default: newest first
    
    def get_queryset(self):
        """Optimize queryset with select_related to avoid N+1 queries."""
        return LoginAttempt.objects.select_related('user').only(
            'id', 'user', 'ip_address', 'user_agent', 'successful', 'timestamp',
            'user__id', 'user__username', 'user__email'
        ).order_by('-timestamp')

