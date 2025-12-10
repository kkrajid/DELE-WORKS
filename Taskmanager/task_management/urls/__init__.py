"""
Main URL Configuration
Aggregates all URL patterns for the task management application.
"""
from django.conf import settings
from django.urls import path, include

# Include modular URL patterns
urlpatterns = [
    path('auth/', include('task_management.urls.auth')),
    path('', include('task_management.urls.api')),
]

# Add API authentication URLs only in debug mode
if settings.DEBUG:
    urlpatterns += [
        path('api-auth/', include('rest_framework.urls')),
    ]
