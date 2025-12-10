"""
Views Package
Exports all views and shared utilities for the task management API.
"""
from .authentication import (
    LoginView,
    RegisterView,
    VerifyEmailView,
    PasswordResetRequestView,
    PasswordResetConfirmView,
    ResendVerificationEmailView,
)
from .users import UserViewSet
from .projects import ProjectViewSet
from .tasks import TaskViewSet
from .reports import TaskReportViewSet
from .dashboard import DashboardView
from .login_attempts import LoginAttemptViewSet
from .epics import EpicViewSet
from .sprints import SprintViewSet
from .pagination import StandardResultsSetPagination, LargeResultsSetPagination

# Supporting views are imported directly in urls/api.py to avoid circular imports

__all__ = [
    'LoginView',
    'RegisterView',
    'VerifyEmailView',
    'PasswordResetRequestView',
    'PasswordResetConfirmView',
    'ResendVerificationEmailView',
    'UserViewSet',
    'ProjectViewSet',
    'TaskViewSet',
    'TaskReportViewSet',
    'DashboardView',
    'LoginAttemptViewSet',
    'EpicViewSet',
    'SprintViewSet',
    'StandardResultsSetPagination',
    'LargeResultsSetPagination',
]

