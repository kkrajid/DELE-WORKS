"""
Serializers Package
Exports all serializers for the task management API.
"""
from .authentication import (
    UserRegistrationSerializer,
    ResendVerificationSerializer,
    EmailVerificationSerializer,
    PasswordResetRequestSerializer,
    SetNewPasswordSerializer,
)
from .users import UserSerializer
from .projects import ProjectSerializer
from .tasks import TaskSerializer
from .reports import TaskReportSerializer
from .epics import EpicSerializer
from .sprints import SprintSerializer
from .login_attempts import LoginAttemptSerializer
from .dashboard import (
    DashboardStatsSerializer,
    TaskStatusDistributionSerializer,
    TaskTrendSerializer,
    ProjectActivitySerializer,
    RecentActivitySerializer,
    GrowthTrendSerializer,
    VelocityTrendSerializer,
    AtRiskProjectSerializer,
    TaskSummarySerializer,
    MemberWorkloadSerializer,
    DashboardResponseSerializer,
)

__all__ = [
    'UserRegistrationSerializer',
    'ResendVerificationSerializer',
    'EmailVerificationSerializer',
    'PasswordResetRequestSerializer',
    'SetNewPasswordSerializer',
    'UserSerializer',
    'ProjectSerializer',
    'TaskSerializer',
    'TaskReportSerializer',
    'EpicSerializer',
    'SprintSerializer',
    'LoginAttemptSerializer',
    'DashboardStatsSerializer',
    'TaskStatusDistributionSerializer',
    'TaskTrendSerializer',
    'ProjectActivitySerializer',
    'RecentActivitySerializer',
    'GrowthTrendSerializer',
    'VelocityTrendSerializer',
    'AtRiskProjectSerializer',
    'TaskSummarySerializer',
    'MemberWorkloadSerializer',
    'DashboardResponseSerializer',
]

