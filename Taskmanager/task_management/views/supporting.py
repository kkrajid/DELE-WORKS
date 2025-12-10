"""
Supporting API Views
Provides additional utility endpoints for frontend support.
"""
import logging
from datetime import timedelta

# Django imports
from django.db.models import Q
from django.utils import timezone
from django.core.cache import cache

# Django REST Framework imports
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

# Local imports
from ..models import Task, Project, Epic, Sprint, User
from ..permissions import IsVerified
from ..serializers import UserSerializer, TaskSerializer, ProjectSerializer, EpicSerializer, SprintSerializer

logger = logging.getLogger(__name__)


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsVerified])
def current_user_profile(request):
    """
    Get current authenticated user's profile.
    Endpoint: GET /api/v1/profile/
    """
    try:
        serializer = UserSerializer(request.user)
        return Response(serializer.data)
    except Exception as e:
        logger.error(f"Error fetching user profile: {str(e)}")
        return Response(
            {"error": "Failed to fetch user profile", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsVerified])
def global_search(request):
    """
    Global search across projects, tasks, epics, and sprints.
    Endpoint: GET /api/v1/search/?q=search_term&type=project|task|epic|sprint
    """
    try:
        query = request.query_params.get('q', '').strip()
        search_type = request.query_params.get('type', 'all')  # all, project, task, epic, sprint
        
        if not query:
            return Response(
                {"error": "Search query 'q' is required", "code": "missing_query"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        user = request.user
        results = {
            'query': query,
            'projects': [],
            'tasks': [],
            'epics': [],
            'sprints': []
        }
        
        # Filter querysets based on user role
        if user.role == 'SuperAdmin':
            projects_qs = Project.objects.all()
            tasks_qs = Task.objects.all()
            epics_qs = Epic.objects.all()
            sprints_qs = Sprint.objects.all()
        elif user.role == 'Admin':
            projects_qs = Project.objects.filter(Q(created_by=user) | Q(members=user)).distinct()
            tasks_qs = Task.objects.filter(project__in=projects_qs)
            epics_qs = Epic.objects.filter(project__in=projects_qs)
            sprints_qs = Sprint.objects.filter(project__in=projects_qs)
        else:
            projects_qs = Project.objects.filter(members=user)
            tasks_qs = Task.objects.filter(assigned_to=user)
            epics_qs = Epic.objects.filter(project__in=projects_qs)
            sprints_qs = Sprint.objects.filter(project__in=projects_qs)
        
        # Search projects
        if search_type in ['all', 'project']:
            projects = projects_qs.filter(
                Q(name__icontains=query) | Q(description__icontains=query)
            ).select_related('created_by')[:10]
            results['projects'] = ProjectSerializer(projects, many=True).data
        
        # Search tasks
        if search_type in ['all', 'task']:
            tasks = tasks_qs.filter(
                Q(title__icontains=query) | Q(description__icontains=query)
            ).select_related('project', 'assigned_to', 'created_by')[:20]
            results['tasks'] = TaskSerializer(tasks, many=True).data
        
        # Search epics
        if search_type in ['all', 'epic']:
            epics = epics_qs.filter(
                Q(title__icontains=query) | Q(description__icontains=query)
            ).select_related('project', 'created_by')[:10]
            results['epics'] = EpicSerializer(epics, many=True).data
        
        # Search sprints
        if search_type in ['all', 'sprint']:
            sprints = sprints_qs.filter(
                Q(name__icontains=query) | Q(goal__icontains=query)
            ).select_related('project', 'created_by')[:10]
            results['sprints'] = SprintSerializer(sprints, many=True).data
        
        # Calculate total count
        total_count = (
            len(results['projects']) + len(results['tasks']) + 
            len(results['epics']) + len(results['sprints'])
        )
        results['total_count'] = total_count
        
        return Response(results)
    except Exception as e:
        logger.error(f"Error in global search: {str(e)}")
        return Response(
            {"error": "Search failed", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsVerified])
def activity_feed(request):
    """
    Get recent activity feed across user's accessible projects.
    Endpoint: GET /api/v1/activity/?limit=20&project_id=uuid
    """
    try:
        limit = int(request.query_params.get('limit', 20))
        project_id = request.query_params.get('project_id')
        
        user = request.user
        activities = []
        
        # Get accessible projects
        if user.role == 'SuperAdmin':
            projects_qs = Project.objects.all()
        elif user.role == 'Admin':
            projects_qs = Project.objects.filter(Q(created_by=user) | Q(members=user)).distinct()
        else:
            projects_qs = Project.objects.filter(members=user)
        
        if project_id:
            projects_qs = projects_qs.filter(id=project_id)
        
        # Get recent tasks
        tasks = Task.objects.filter(
            project__in=projects_qs
        ).select_related('project', 'created_by', 'assigned_to').order_by('-created_at')[:limit]
        
        for task in tasks:
            activities.append({
                'type': 'task_created',
                'id': str(task.id),
                'title': task.title,
                'description': f"Task '{task.title}' created in project '{task.project.name}'",
                'user': task.created_by.username,
                'user_id': str(task.created_by.id),
                'project_id': str(task.project.id),
                'project_name': task.project.name,
                'timestamp': task.created_at,
                'object_url': f'/tasks/{task.id}'
            })
        
        # Sort by timestamp and limit
        activities.sort(key=lambda x: x['timestamp'], reverse=True)
        activities = activities[:limit]
        
        return Response({
            'activities': activities,
            'count': len(activities)
        })
    except Exception as e:
        logger.error(f"Error fetching activity feed: {str(e)}")
        return Response(
            {"error": "Failed to fetch activity feed", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsVerified])
def bulk_update_tasks(request):
    """
    Bulk update tasks (status, priority, assignee, etc.).
    Endpoint: POST /api/v1/tasks/bulk-update/
    Body: { "task_ids": [uuid1, uuid2], "updates": {"status": "Completed", "priority": 2} }
    """
    try:
        from ..permissions import IsAdminOrHigher
        
        # Only Admin+ can bulk update
        if request.user.role not in ['Admin', 'SuperAdmin']:
            return Response(
                {"error": "Permission denied. Only Admin+ can bulk update tasks.", "code": "permission_denied"},
                status=status.HTTP_403_FORBIDDEN
            )
        
        task_ids = request.data.get('task_ids', [])
        updates = request.data.get('updates', {})
        
        if not task_ids:
            return Response(
                {"error": "task_ids is required", "code": "missing_task_ids"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if not updates:
            return Response(
                {"error": "updates object is required", "code": "missing_updates"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get accessible tasks
        if request.user.role == 'SuperAdmin':
            tasks = Task.objects.filter(id__in=task_ids)
        else:
            projects_qs = Project.objects.filter(Q(created_by=request.user) | Q(members=request.user)).distinct()
            tasks = Task.objects.filter(id__in=task_ids, project__in=projects_qs)
        
        # Validate updates
        allowed_fields = ['status', 'priority', 'assigned_to', 'due_date']
        for field in updates.keys():
            if field not in allowed_fields:
                return Response(
                    {"error": f"Field '{field}' is not allowed for bulk update", "code": "invalid_field"},
                    status=status.HTTP_400_BAD_REQUEST
                )
        
        # Update tasks
        updated_count = tasks.update(**updates)
        
        # If status changed to Completed, set completed_date
        if 'status' in updates and updates['status'] == 'Completed':
            tasks.filter(status='Completed').update(completed_date=timezone.now().date())
        
        return Response({
            "message": f"Successfully updated {updated_count} task(s)",
            "updated_count": updated_count
        })
    except Exception as e:
        logger.error(f"Error in bulk update tasks: {str(e)}")
        return Response(
            {"error": "Bulk update failed", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsVerified])
def user_management_stats(request):
    """
    Get user management statistics for SuperAdmin.
    Endpoint: GET /api/v1/user-management-stats/?search=...&role=...&is_active=...
    Query params:
        - search: Search term for username/email (optional)
        - role: Filter by role (optional)
        - is_active: Filter by active status (optional: true/false)
    """
    try:
        from ..permissions import IsSuperAdmin
        
        # Only SuperAdmin can access user management stats
        if request.user.role != 'SuperAdmin':
            return Response(
                {"error": "Only SuperAdmin can view user management statistics", "code": "permission_denied"},
                status=status.HTTP_403_FORBIDDEN
            )
        
        from django.db.models import Count, Q
        from ..models import User
        
        # Get all users queryset
        queryset = User.objects.all()
        
        # Apply filters if provided (for accurate stats with filters)
        search = request.query_params.get('search', '').strip()
        role_filter = request.query_params.get('role', '').strip()
        is_active_filter = request.query_params.get('is_active', '').strip()
        
        if search:
            queryset = queryset.filter(
                Q(username__icontains=search) | Q(email__icontains=search)
            )
        
        if role_filter:
            queryset = queryset.filter(role=role_filter)
        
        if is_active_filter:
            is_active_bool = is_active_filter.lower() == 'true'
            queryset = queryset.filter(is_active=is_active_bool)
        
        # Calculate statistics using aggregation
        stats = queryset.aggregate(
            total=Count('id'),
            active=Count('id', filter=Q(is_active=True)),
            inactive=Count('id', filter=Q(is_active=False)),
            admins=Count('id', filter=Q(role__in=['Admin', 'SuperAdmin'])),
            regular_users=Count('id', filter=Q(role='User'))
        )
        
        return Response({
            'total': stats['total'] or 0,
            'active': stats['active'] or 0,
            'inactive': stats['inactive'] or 0,
            'admins': stats['admins'] or 0,
            'users': stats['regular_users'] or 0
        })
    except Exception as e:
        logger.error(f"Error fetching user management stats: {str(e)}")
        return Response(
            {"error": "Failed to fetch user management statistics", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsVerified])
def quick_stats(request):
    """
    Get quick statistics for dashboard widgets.
    Endpoint: GET /api/v1/quick-stats/
    """
    try:
        user = request.user
        today = timezone.now().date()
        
        # Cache key
        cache_key = f"quick_stats_{user.id}_{user.role}"
        cached_stats = cache.get(cache_key)
        
        if cached_stats:
            return Response(cached_stats)
        
        stats = {}
        
        if user.role == 'SuperAdmin':
            # Optimize: use single aggregation query
            from django.db.models import Count, Q
            task_stats = Task.objects.aggregate(
                total=Count('id'),
                overdue=Count('id', filter=Q(
                    due_date__lt=today,
                    status__in=['To Do', 'In Progress']
                )),
                completed_today=Count('id', filter=Q(
                    completed_date=today,
                    status='Completed'
                ))
            )
            project_stats = Project.objects.aggregate(
                total=Count('id'),
                active=Count('id', filter=Q(is_active=True))
            )
            user_stats = User.objects.aggregate(
                total=Count('id'),
                active=Count('id', filter=Q(is_active=True))
            )
            stats = {
                'total_projects': project_stats['total'],
                'active_projects': project_stats['active'],
                'total_tasks': task_stats['total'],
                'overdue_tasks': task_stats['overdue'],
                'completed_tasks_today': task_stats['completed_today'],
                'total_users': user_stats['total'],
                'active_users': user_stats['active'],
            }
        elif user.role == 'Admin':
            from django.db.models import Count, Q
            projects_qs = Project.objects.filter(Q(created_by=user) | Q(members=user)).distinct()
            tasks_qs = Task.objects.filter(project__in=projects_qs)
            
            # Optimize: use single aggregation query
            task_stats = tasks_qs.aggregate(
                total=Count('id'),
                overdue=Count('id', filter=Q(
                    due_date__lt=today,
                    status__in=['To Do', 'In Progress']
                )),
                completed_today=Count('id', filter=Q(
                    completed_date=today,
                    status='Completed'
                ))
            )
            project_stats = projects_qs.aggregate(
                total=Count('id'),
                active=Count('id', filter=Q(is_active=True))
            )
            stats = {
                'total_projects': project_stats['total'],
                'active_projects': project_stats['active'],
                'total_tasks': task_stats['total'],
                'overdue_tasks': task_stats['overdue'],
                'completed_tasks_today': task_stats['completed_today'],
            }
        else:
            tasks_qs = Task.objects.filter(assigned_to=user)
            projects_qs = Project.objects.filter(members=user)
            
            # Optimize: use single aggregation query
            from django.db.models import Count, Q
            task_stats = tasks_qs.aggregate(
                total=Count('id'),
                overdue=Count('id', filter=Q(
                    due_date__lt=today,
                    status__in=['To Do', 'In Progress']
                )),
                completed_today=Count('id', filter=Q(
                    completed_date=today,
                    status='Completed'
                ))
            )
            stats = {
                'my_tasks': task_stats['total'],
                'my_overdue_tasks': task_stats['overdue'],
                'my_completed_today': task_stats['completed_today'],
                'my_projects': projects_qs.only('id').count(),
            }
        
        # Cache for 1 minute
        cache.set(cache_key, stats, timeout=60)
        return Response(stats)
    except Exception as e:
        logger.error(f"Error fetching quick stats: {str(e)}")
        return Response(
            {"error": "Failed to fetch quick stats", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsVerified])
def my_tasks_summary(request):
    """
    Get summary of current user's tasks grouped by status.
    Endpoint: GET /api/v1/my-tasks-summary/
    """
    try:
        user = request.user
        tasks = Task.objects.filter(assigned_to=user)
        
        summary = {
            'total': tasks.count(),
            'by_status': {},
            'by_priority': {},
            'overdue_count': tasks.filter(
                due_date__lt=timezone.now().date(),
                status__in=['To Do', 'In Progress']
            ).count(),
            'due_today': tasks.filter(
                due_date=timezone.now().date(),
                status__in=['To Do', 'In Progress']
            ).count(),
            'due_this_week': tasks.filter(
                due_date__gte=timezone.now().date(),
                due_date__lte=timezone.now().date() + timedelta(days=7),
                status__in=['To Do', 'In Progress']
            ).count(),
        }
        
        # Group by status
        from django.db.models import Count
        status_counts = tasks.values('status').annotate(count=Count('id'))
        summary['by_status'] = {item['status']: item['count'] for item in status_counts}
        
        # Group by priority
        priority_counts = tasks.values('priority').annotate(count=Count('id'))
        summary['by_priority'] = {str(item['priority']): item['count'] for item in priority_counts}
        
        return Response(summary)
    except Exception as e:
        logger.error(f"Error fetching my tasks summary: {str(e)}")
        return Response(
            {"error": "Failed to fetch tasks summary", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['GET'])
@permission_classes([IsAuthenticated, IsVerified])
def available_users_for_project(request):
    """
    Get list of users available to be added as project members.
    Returns only active and verified users.
    Endpoint: GET /api/v1/users/available-for-project/?search=term&exclude_project=uuid
    Query params:
        - search: Search term for username/email (optional)
        - exclude_project: Project UUID to exclude already added members (optional)
        - role: Filter by role (optional)
    """
    try:
        from ..permissions import IsAdminOrHigher
        
        # Only Admin+ can see all users for project member selection
        if request.user.role not in ['Admin', 'SuperAdmin']:
            return Response(
                {"error": "Permission denied. Only Admin+ can view available users.", "code": "permission_denied"},
                status=status.HTTP_403_FORBIDDEN
            )
        
        search_term = request.query_params.get('search', '').strip()
        exclude_project_id = request.query_params.get('exclude_project')
        role_filter = request.query_params.get('role')
        
        # Get active and verified users only
        queryset = User.objects.filter(
            is_active=True,
            is_verified=True
        ).only('id', 'username', 'email', 'role', 'is_active', 'is_verified').order_by('username')
        
        # Apply search filter
        if search_term:
            queryset = queryset.filter(
                Q(username__icontains=search_term) | Q(email__icontains=search_term)
            )
        
        # Apply role filter
        if role_filter:
            queryset = queryset.filter(role=role_filter)
        
        # Exclude users already in project if exclude_project is provided
        if exclude_project_id:
            try:
                project = Project.objects.get(id=exclude_project_id)
                existing_member_ids = project.members.values_list('id', flat=True)
                queryset = queryset.exclude(id__in=existing_member_ids)
            except Project.DoesNotExist:
                pass  # If project doesn't exist, don't exclude anything
        
        # Limit results for performance (pagination can be added if needed)
        users = queryset[:100]
        
        # Format response for frontend (simple format for dropdowns)
        users_data = [
            {
                'id': str(user.id),
                'username': user.username,
                'email': user.email,
                'role': user.role,
                'display_name': f"{user.username} ({user.email})"
            }
            for user in users
        ]
        
        return Response({
            'users': users_data,
            'count': len(users_data),
            'total_available': queryset.count() if not search_term else len(users_data)
        })
    except Exception as e:
        logger.error(f"Error fetching available users: {str(e)}")
        return Response(
            {"error": "Failed to fetch available users", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['POST'])
@permission_classes([IsAuthenticated, IsVerified])
def bulk_add_project_members(request):
    """
    Bulk add multiple members to a project at once.
    Endpoint: POST /api/v1/projects/bulk-add-members/
    Body: { "project_id": "uuid", "user_ids": ["uuid1", "uuid2"] }
    """
    try:
        from ..permissions import IsAdminOrHigher
        
        # Only Admin+ can add members
        if request.user.role not in ['Admin', 'SuperAdmin']:
            return Response(
                {"error": "Permission denied. Only Admin+ can add members.", "code": "permission_denied"},
                status=status.HTTP_403_FORBIDDEN
            )
        
        project_id = request.data.get('project_id')
        user_ids = request.data.get('user_ids', [])
        
        if not project_id:
            return Response(
                {"error": "project_id is required", "code": "missing_project_id"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        if not user_ids:
            return Response(
                {"error": "user_ids array is required", "code": "missing_user_ids"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Get project
        try:
            if request.user.role == 'SuperAdmin':
                project = Project.objects.get(id=project_id)
            else:
                project = Project.objects.filter(
                    Q(id=project_id),
                    Q(created_by=request.user) | Q(members=request.user)
                ).first()
                if not project:
                    return Response(
                        {"error": "Project not found or access denied", "code": "project_not_found"},
                        status=status.HTTP_404_NOT_FOUND
                    )
        except Project.DoesNotExist:
            return Response(
                {"error": "Project not found", "code": "project_not_found"},
                status=status.HTTP_404_NOT_FOUND
            )
        
        # Get users - optimize with only()
        users = User.objects.filter(
            id__in=user_ids,
            is_active=True,
            is_verified=True
        ).only('id', 'username', 'email', 'is_active', 'is_verified')
        
        if users.count() != len(user_ids):
            return Response(
                {"error": "Some users not found or not available", "code": "invalid_users"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Filter out users already in project
        existing_member_ids = set(project.members.values_list('id', flat=True))
        new_users = [user for user in users if user.id not in existing_member_ids]
        
        if not new_users:
            return Response(
                {"error": "All users are already members of this project", "code": "all_already_members"},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # Add members
        project.members.add(*new_users)
        
        # Send notifications (import here to avoid circular import)
        from django.conf import settings
        from django.core.mail import send_mail
        from django.template.loader import render_to_string
        from django.utils.html import strip_tags
        
        frontend_url = getattr(settings, 'FRONTEND_URL', 'http://localhost:3000')
        project_url = f"{frontend_url}/projects/{project.id}"
        
        for user in new_users:
            try:
                subject = f"You've been added to project {project.name}"
                html_message = render_to_string('project_notification.html', {
                    'user': user,
                    'project': project,
                    'project_url': project_url,
                    'notification_type': 'member_added'
                })
                plain_message = strip_tags(html_message)
                
                send_mail(
                    subject,
                    plain_message,
                    settings.DEFAULT_FROM_EMAIL,
                    [user.email],
                    html_message=html_message,
                    fail_silently=False,
                )
                logger.info(f"Project notification sent to {user.email}")
            except Exception as e:
                logger.error(f"Failed to send notification to {user.email}: {str(e)}")
        
        logger.info(f"Bulk added {len(new_users)} members to project {project.name} by {request.user.username}")
        
        return Response({
            "message": f"Successfully added {len(new_users)} member(s) to project",
            "added_count": len(new_users),
            "skipped_count": len(user_ids) - len(new_users),
            "added_users": [
                {
                    'id': str(user.id),
                    'username': user.username,
                    'email': user.email
                }
                for user in new_users
            ]
        })
    except Exception as e:
        logger.error(f"Error in bulk add project members: {str(e)}")
        return Response(
            {"error": "Failed to add members", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )

