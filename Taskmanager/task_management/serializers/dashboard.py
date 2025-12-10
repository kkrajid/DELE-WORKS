"""
Dashboard Serializers
Defines serializers for dashboard response data structures.
"""
# Django REST Framework imports
from rest_framework import serializers

# Local imports
from .login_attempts import LoginAttemptSerializer


class DashboardStatsSerializer(serializers.Serializer):
    """Serializer for basic dashboard statistics."""
    total_projects = serializers.IntegerField(required=False)
    active_projects = serializers.IntegerField(required=False)
    total_tasks = serializers.IntegerField(required=False)
    completed_tasks = serializers.IntegerField(required=False)
    overdue_tasks = serializers.IntegerField(required=False)
    high_priority_overdue = serializers.IntegerField(required=False)
    total_users = serializers.IntegerField(required=False)
    active_users = serializers.IntegerField(required=False)


class TaskStatusDistributionSerializer(serializers.Serializer):
    """Serializer for task status distribution."""
    status = serializers.CharField()
    count = serializers.IntegerField()


class TaskTrendSerializer(serializers.Serializer):
    """Serializer for task trend data."""
    date = serializers.CharField()
    created = serializers.IntegerField()
    completed = serializers.IntegerField()


class ProjectActivitySerializer(serializers.Serializer):
    """Serializer for project activity data."""
    project_name = serializers.CharField()
    task_count = serializers.IntegerField()


class RecentActivitySerializer(serializers.Serializer):
    """Serializer for recent activity data."""
    type = serializers.CharField()
    description = serializers.CharField()
    user_name = serializers.CharField()
    time_ago = serializers.CharField()
    timestamp = serializers.DateTimeField(required=False)


class GrowthTrendSerializer(serializers.Serializer):
    """Serializer for user growth trend data."""
    date = serializers.CharField()
    count = serializers.IntegerField()


class VelocityTrendSerializer(serializers.Serializer):
    """Serializer for velocity trend data."""
    date = serializers.CharField()
    count = serializers.IntegerField()


class AtRiskProjectSerializer(serializers.Serializer):
    """Serializer for at-risk project data."""
    id = serializers.CharField()  # UUID as string for JSON compatibility
    name = serializers.CharField()
    overdue_count = serializers.IntegerField()


class TaskSummarySerializer(serializers.Serializer):
    """Serializer for task summary data."""
    id = serializers.CharField()  # UUID as string for JSON compatibility
    title = serializers.CharField()
    due_date = serializers.DateField()
    priority = serializers.IntegerField()
    status = serializers.CharField()
    project_id = serializers.CharField()  # UUID as string for JSON compatibility


class MemberWorkloadSerializer(serializers.Serializer):
    """Serializer for member workload data."""
    user_name = serializers.CharField()
    task_count = serializers.IntegerField()


class RecentUserSerializer(serializers.Serializer):
    """Serializer for recent user data (SuperAdmin only)."""
    id = serializers.CharField()  # UUID as string for JSON compatibility
    username = serializers.CharField()
    email = serializers.EmailField()
    role = serializers.CharField()
    is_active = serializers.BooleanField()
    date_joined = serializers.DateTimeField()
    last_login = serializers.DateTimeField(required=False, allow_null=True)


class RoleDistributionSerializer(serializers.Serializer):
    """Serializer for role distribution data."""
    role = serializers.CharField()
    count = serializers.IntegerField()


class DashboardResponseSerializer(serializers.Serializer):
    """
    Serializer for the complete dashboard response to ensure structure consistency.
    All fields are optional with defaults to support different role-based responses.
    """
    # Common Statistics (All Roles)
    total_projects = serializers.IntegerField(default=0)
    active_projects = serializers.IntegerField(default=0)
    total_tasks = serializers.IntegerField(default=0)
    completed_tasks = serializers.IntegerField(default=0)
    overdue_tasks = serializers.IntegerField(default=0)
    high_priority_overdue = serializers.IntegerField(default=0)
    total_users = serializers.IntegerField(default=0)
    active_users = serializers.IntegerField(default=0)
    
    # Common Activity & Trends (All Roles)
    task_status_distribution = TaskStatusDistributionSerializer(many=True, default=[])
    task_trend = TaskTrendSerializer(many=True, default=[])
    project_activity = ProjectActivitySerializer(many=True, default=[])
    recent_activity = RecentActivitySerializer(many=True, default=[])
    
    # SuperAdmin Only Fields
    global_overdue_tasks = serializers.IntegerField(default=0, required=False)
    tasks_created_today = serializers.IntegerField(default=0, required=False)
    growth_trend = GrowthTrendSerializer(many=True, default=[], required=False)
    member_workload = MemberWorkloadSerializer(many=True, default=[], required=False)
    recent_users = RecentUserSerializer(many=True, default=[], required=False)
    role_distribution = RoleDistributionSerializer(many=True, default=[], required=False)
    failed_logins_24h = serializers.IntegerField(default=0, required=False)
    active_sessions = serializers.IntegerField(default=0, required=False)
    recent_login_attempts = LoginAttemptSerializer(many=True, default=[], required=False)
    
    # Admin Only Fields
    at_risk_projects = AtRiskProjectSerializer(many=True, default=[], required=False)
    velocity_trend = VelocityTrendSerializer(many=True, default=[], required=False)
    
    # User Only Fields
    my_overdue_count = serializers.IntegerField(default=0, required=False)
    next_deadlines = TaskSummarySerializer(many=True, default=[], required=False)
    productivity_score = serializers.FloatField(default=0, required=False)

