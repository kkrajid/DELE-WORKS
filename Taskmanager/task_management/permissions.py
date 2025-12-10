"""
Custom Permissions
Defines role-based and object-level permissions for API endpoints.
"""
# Django REST Framework imports
from rest_framework import permissions

class IsSuperAdmin(permissions.BasePermission):
    """Grants access only to SuperAdmin users."""
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'SuperAdmin'

class IsAdminOrHigher(permissions.BasePermission):
    """Grants access to Admin and SuperAdmin users."""
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in ['Admin', 'SuperAdmin']

class IsProjectMemberOrAdmin(permissions.BasePermission):
    """Grants access to project members or Admin/SuperAdmin users."""
    def has_object_permission(self, request, view, obj):
        if request.user.role in ['Admin', 'SuperAdmin']:
            return True
        return request.user in obj.members.all()

class IsTaskAssigneeOrCreatorOrAdmin(permissions.BasePermission):
    """Grants access to task assignees, creators, or Admin/SuperAdmin users."""
    def has_object_permission(self, request, view, obj):
        if request.user.role in ['Admin', 'SuperAdmin']:
            return True
        return obj.assigned_to == request.user or obj.created_by == request.user

class CanModifyProject(permissions.BasePermission):
    """Grants modification access to project creators or SuperAdmin users."""
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return obj.created_by == request.user or request.user.role == 'SuperAdmin'

class IsReportOwnerOrAdmin(permissions.BasePermission):
    """Grants access to report owners or Admin/SuperAdmin users."""
    def has_object_permission(self, request, view, obj):
        if request.user.role in ['Admin', 'SuperAdmin']:
            return True
        return obj.user == request.user

class IsSelf(permissions.BasePermission):
    """Grants access to users accessing their own data."""
    def has_object_permission(self, request, view, obj):
        return obj == request.user

class IsVerified(permissions.BasePermission):
    """Ensures the user has verified their email."""
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_verified