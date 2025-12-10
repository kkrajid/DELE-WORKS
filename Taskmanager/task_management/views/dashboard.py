"""
Dashboard Views
Handles dashboard data aggregation and caching.
"""
import logging
from datetime import timedelta, datetime

# Django imports
from django.core.cache import cache
from django.utils import timezone

# Django REST Framework imports
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from ..permissions import IsVerified
from rest_framework.response import Response
from rest_framework.views import APIView

# Local imports
from ..models import LoginAttempt
from ..serializers import LoginAttemptSerializer
from ..services import DashboardService

logger = logging.getLogger(__name__)


class DashboardView(APIView):
    """Dashboard endpoint with caching."""
    permission_classes = [IsAuthenticated, IsVerified]

    def get(self, request):
        """Get dashboard data for the authenticated user."""
        try:
            user = request.user
            
            # Date handling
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

            # Cache key generation
            cache_key = f"dashboard_data_{user.id}_{user.role}_{date_from}_{date_to}"
            cached_data = cache.get(cache_key)

            if cached_data:
                logger.info(f"Serving dashboard data from cache for user {user.username}")
                return Response(cached_data)

            # Fetch data from service
            logger.info(f"Fetching dashboard data for user {user.username} ({user.role})")
            dashboard_data = DashboardService.get_dashboard_data(user, date_from, date_to)

            # Ensure all datetime objects are serialized properly
            # Manually serialize LoginAttempt objects if present
            if 'recent_login_attempts' in dashboard_data and dashboard_data['recent_login_attempts']:
                dashboard_data['recent_login_attempts'] = LoginAttemptSerializer(
                    instance=dashboard_data['recent_login_attempts'], 
                    many=True
                ).data
            
            # Ensure all data is JSON serializable (DRF Response handles this, but explicit for cache)
            from django.core.serializers.json import DjangoJSONEncoder
            import json
            # Convert to JSON and back to ensure all datetime objects are serialized
            dashboard_data = json.loads(json.dumps(dashboard_data, cls=DjangoJSONEncoder))
            
            # Cache the response (5 minutes TTL)
            cache.set(cache_key, dashboard_data, timeout=300)
            return Response(dashboard_data)
        
        except Exception as e:
            logger.error(f"Error in DashboardView: {str(e)}")
            return Response(
                {"error": "Failed to load dashboard data.", "details": str(e)}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

