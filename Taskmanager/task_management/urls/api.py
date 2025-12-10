"""
API URL Patterns
Defines all application API endpoints.
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter

from ..views import (
    UserViewSet,
    ProjectViewSet,
    TaskViewSet,
    TaskReportViewSet,
    DashboardView,
    LoginAttemptViewSet,
    EpicViewSet,
    SprintViewSet,
)
from ..views.supporting import (
    current_user_profile,
    global_search,
    activity_feed,
    bulk_update_tasks,
    quick_stats,
    my_tasks_summary,
    available_users_for_project,
    bulk_add_project_members,
    user_management_stats,
)

router = DefaultRouter()
router.register(r'users', UserViewSet, basename='user')
router.register(r'projects', ProjectViewSet, basename='project')
router.register(r'tasks', TaskViewSet, basename='task')
router.register(r'task-reports', TaskReportViewSet, basename='taskreport')
router.register(r'auth/login-attempts', LoginAttemptViewSet, basename='loginattempt')
router.register(r'epics', EpicViewSet, basename='epic')
router.register(r'sprints', SprintViewSet, basename='sprint')

urlpatterns = [
    path('dashboard/', DashboardView.as_view(), name='dashboard'),
    # Supporting endpoints (must be before router to avoid conflicts)
    path('profile/', current_user_profile, name='current-user-profile'),
    path('search/', global_search, name='global-search'),
    path('activity/', activity_feed, name='activity-feed'),
    path('quick-stats/', quick_stats, name='quick-stats'),
    path('my-tasks-summary/', my_tasks_summary, name='my-tasks-summary'),
    path('tasks/bulk-update/', bulk_update_tasks, name='bulk-update-tasks'),
    path('users/available-for-project/', available_users_for_project, name='available-users-for-project'),
    path('user-management-stats/', user_management_stats, name='user-management-stats'),
    path('projects/bulk-add-members/', bulk_add_project_members, name='bulk-add-project-members'),
    # Router URLs (must be last to avoid conflicts with specific paths)
    path('', include(router.urls)),
    # Nested routes
    path('projects/<uuid:project_pk>/tasks/', 
         TaskViewSet.as_view({'get': 'list', 'post': 'create'}), 
         name='project-tasks-list'),
    path('projects/<uuid:pk>/members/', 
         ProjectViewSet.as_view({'get': 'members'}), 
         name='project-members'),
    path('projects/<uuid:pk>/epics/', 
         ProjectViewSet.as_view({'get': 'epics'}), 
         name='project-epics'),
    path('projects/<uuid:pk>/sprints/', 
         ProjectViewSet.as_view({'get': 'sprints'}), 
         name='project-sprints'),
    path('tasks/<uuid:task_pk>/reports/', 
         TaskReportViewSet.as_view({'get': 'list', 'post': 'create'}), 
         name='task-reports-list'),
    path('epics/<uuid:epic_pk>/tasks/', 
         EpicViewSet.as_view({'get': 'tasks'}), 
         name='epic-tasks'),
    path('sprints/<uuid:sprint_pk>/tasks/', 
         SprintViewSet.as_view({'get': 'tasks'}), 
         name='sprint-tasks'),
]

