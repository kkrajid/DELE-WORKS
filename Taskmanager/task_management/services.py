"""
Dashboard Service
Provides aggregated dashboard data based on user roles.
"""
import logging
from datetime import timedelta, datetime

# Django imports
from django.db.models import Count, Q
from django.db.models.functions import TruncDate
from django.utils import timezone

# Third-party imports
from knox.models import AuthToken

# Local imports
from .models import Project, Task, User, LoginAttempt

logger = logging.getLogger(__name__)

class DashboardService:
    @staticmethod
    def get_dashboard_data(user, date_from, date_to):
        """
        Get dashboard data based on user role.
        """
        try:
            # Parse dates if they are strings
            if isinstance(date_from, str):
                date_from = datetime.fromisoformat(date_from).date()
            if isinstance(date_to, str):
                date_to = datetime.fromisoformat(date_to).date()

            # Initialize default structure
            data = {
                'total_projects': 0,
                'active_projects': 0,
                'total_tasks': 0,
                'completed_tasks': 0,
                'overdue_tasks': 0,
                'high_priority_overdue': 0,
                'total_users': 0,
                'active_users': 0,
                'task_status_distribution': [],
                'task_trend': [],
                'project_activity': [],
                'recent_activity': [],
                'recent_login_attempts': []
            }

            # Get role-specific data
            if user.role == 'SuperAdmin':
                data.update(DashboardService._get_superadmin_stats(date_from, date_to))
                # SuperAdmin sees all login attempts
                data['recent_login_attempts'] = list(LoginAttempt.objects.select_related('user').order_by('-timestamp')[:5])
            elif user.role == 'Admin':
                data.update(DashboardService._get_admin_stats(user, date_from, date_to))
            else:
                data.update(DashboardService._get_user_stats(user, date_from, date_to))
            
            return data

        except Exception as e:
            logger.error(f"Error in DashboardService: {str(e)}")
            raise

    @staticmethod
    def _get_superadmin_stats(date_from, date_to):
        today = timezone.now().date()
        
        # Original Stats
        task_stats = Task.objects.aggregate(
            total=Count('id'),
            completed=Count('id', filter=Q(status='Completed')),
            overdue=Count('id', filter=Q(
                due_date__lt=today,
                status__in=['To Do', 'In Progress']
            )),
            high_priority_overdue=Count('id', filter=Q(
                due_date__lt=today,
                status__in=['To Do', 'In Progress'],
                priority__gte=3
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

        # Growth Trend
        growth_trend = []
        if date_from and date_to:
             registrations = User.objects.filter(
                 date_joined__date__gte=date_from,
                 date_joined__date__lte=date_to
             ).annotate(
                 date=TruncDate('date_joined')
             ).values('date').annotate(
                 count=Count('id')
             ).order_by('date')
             
             reg_map = {item['date']: item['count'] for item in registrations}
             delta = (date_to - date_from).days
             for i in range(delta + 1):
                 date = date_from + timedelta(days=i)
                 growth_trend.append({
                     'date': date.isoformat(),
                     'count': reg_map.get(date, 0)
                 })
        
        # Global Member Workload (Top 5 busiest users system-wide) - optimized
        member_workload_qs = User.objects.filter(is_active=True).annotate(
            task_count=Count('assigned_tasks', filter=Q(assigned_tasks__status__in=['To Do', 'In Progress']))
        ).only('username').order_by('-task_count')[:5]

        member_workload = [
            {'user_name': u.username, 'task_count': u.task_count}
            for u in member_workload_qs
        ]

        # Recent Users (last 10 registered with details) - optimized with only()
        recent_users_qs = User.objects.only(
            'id', 'username', 'email', 'role', 'is_active', 'date_joined', 'last_login'
        ).order_by('-date_joined')[:10]
        recent_users = [
            {
                'id': str(u.id),
                'username': u.username,
                'email': u.email,
                'role': u.role,
                'is_active': u.is_active,
                'date_joined': u.date_joined.isoformat() if u.date_joined else None,
                'last_login': u.last_login.isoformat() if u.last_login else None
            }
            for u in recent_users_qs
        ]

        # Role Distribution
        role_distribution_qs = User.objects.values('role').annotate(
            count=Count('id')
        ).order_by('role')
        role_distribution = list(role_distribution_qs)

        # System Health Metrics
        failed_logins_24h = LoginAttempt.objects.filter(
            successful=False,
            timestamp__gte=timezone.now() - timedelta(hours=24)
        ).count()
        
        # Active Sessions
        active_sessions = AuthToken.objects.filter(
            expiry__gt=timezone.now()
        ).count()

        # At Risk Projects (system-wide for SuperAdmin)
        at_risk_projects = Project.objects.annotate(
            overdue_count=Count('tasks', filter=Q(
                tasks__due_date__lt=today,
                tasks__status__in=['To Do', 'In Progress']
            ))
        ).filter(overdue_count__gt=0).order_by('-overdue_count')[:5]
        
        at_risk_data = [
            {'id': str(p.id), 'name': p.name, 'overdue_count': p.overdue_count} 
            for p in at_risk_projects
        ]
        
        # System-wide Velocity Trend
        velocity_trend = DashboardService._calculate_velocity(
            Task.objects.all(), date_from, date_to
        )

        return {
            'total_projects': project_stats['total'],
            'active_projects': project_stats['active'],
            'total_tasks': task_stats['total'],
            'completed_tasks': task_stats['completed'],
            'overdue_tasks': task_stats['overdue'],
            'high_priority_overdue': task_stats['high_priority_overdue'],
            'total_users': user_stats['total'],
            'active_users': user_stats['active'],
            'task_status_distribution': DashboardService._get_task_status_distribution(Task.objects.only('status')),
            'task_trend': DashboardService._get_task_trends(Task.objects.only('created_at', 'completed_date', 'status'), date_from, date_to),
            'project_activity': DashboardService._get_project_activity(Project.objects.only('name', 'id'), None),
            'recent_activity': DashboardService._get_recent_activity(Task.objects.select_related('project', 'created_by').only('title', 'created_at', 'project__name', 'created_by__username')),
            'growth_trend': growth_trend,
            'global_overdue_tasks': task_stats['overdue'],
            'tasks_created_today': Task.objects.filter(created_at__date=today).only('id').count(),
            'member_workload': member_workload,
            'recent_users': recent_users,
            'role_distribution': role_distribution,
            'failed_logins_24h': failed_logins_24h,
            'active_sessions': active_sessions,
            'at_risk_projects': at_risk_data,
            'velocity_trend': velocity_trend
        }

    @staticmethod
    def _get_admin_stats(user, date_from, date_to):
        today = timezone.now().date()
        
        projects_qs = Project.objects.filter(
            Q(created_by=user) | Q(members=user)
        ).distinct()
        tasks_qs = Task.objects.filter(project__in=projects_qs)

        task_stats = tasks_qs.aggregate(
            total=Count('id'),
            completed=Count('id', filter=Q(status='Completed')),
            overdue=Count('id', filter=Q(
                due_date__lt=today,
                status__in=['To Do', 'In Progress']
            )),
            high_priority_overdue=Count('id', filter=Q(
                due_date__lt=today,
                status__in=['To Do', 'In Progress'],
                priority__gte=3
            ))
        )

        project_stats = projects_qs.aggregate(
            total=Count('id'),
            active=Count('id', filter=Q(is_active=True))
        )
        
        user_stats = User.objects.filter(projects__in=projects_qs).distinct().aggregate(
            total=Count('id'),
            active=Count('id', filter=Q(is_active=True))
        )

        # At Risk Projects
        at_risk_projects = projects_qs.annotate(
            overdue_count=Count('tasks', filter=Q(
                tasks__due_date__lt=today,
                tasks__status__in=['To Do', 'In Progress']
            ))
        ).filter(overdue_count__gt=0).order_by('-overdue_count')[:5]
        
        at_risk_data = [{'id': str(p.id), 'name': p.name, 'overdue_count': p.overdue_count} for p in at_risk_projects]

        # Velocity Trend
        velocity_trend = DashboardService._calculate_velocity(tasks_qs, date_from, date_to)

        # Member Workload (Top 5 busiest members) - optimized
        member_workload_qs = User.objects.filter(projects__in=projects_qs).annotate(
            task_count=Count('assigned_tasks', filter=Q(assigned_tasks__status__in=['To Do', 'In Progress']))
        ).only('username').order_by('-task_count')[:5]

        member_workload = [
            {'user_name': u.username, 'task_count': u.task_count}
            for u in member_workload_qs
        ]

        return {
            'total_projects': project_stats['total'],
            'active_projects': project_stats['active'],
            'total_tasks': task_stats['total'],
            'completed_tasks': task_stats['completed'],
            'overdue_tasks': task_stats['overdue'],
            'high_priority_overdue': task_stats['high_priority_overdue'],
            'total_users': user_stats['total'],
            'active_users': user_stats['active'],
            'task_status_distribution': DashboardService._get_task_status_distribution(tasks_qs.only('status')),
            'task_trend': DashboardService._get_task_trends(tasks_qs.only('created_at', 'completed_date', 'status'), date_from, date_to),
            'project_activity': DashboardService._get_project_activity(projects_qs.only('name', 'id'), user),
            'recent_activity': DashboardService._get_recent_activity(tasks_qs.select_related('project', 'created_by').only('title', 'created_at', 'project__name', 'created_by__username')),
            'at_risk_projects': at_risk_data,
            'velocity_trend': velocity_trend,
            'member_workload': member_workload
        }

    @staticmethod
    def _get_user_stats(user, date_from, date_to):
        today = timezone.now().date()
        
        tasks_qs = Task.objects.filter(assigned_to=user)
        projects_qs = Project.objects.filter(members=user)

        task_stats = tasks_qs.aggregate(
            total=Count('id'),
            completed=Count('id', filter=Q(status='Completed')),
            overdue=Count('id', filter=Q(
                due_date__lt=today,
                status__in=['To Do', 'In Progress']
            )),
            high_priority_overdue=Count('id', filter=Q(
                due_date__lt=today,
                status__in=['To Do', 'In Progress'],
                priority__gte=3
            ))
        )

        project_stats = projects_qs.aggregate(
            total=Count('id'),
            active=Count('id', filter=Q(is_active=True))
        )

        # Next Deadlines - optimized with only()
        next_deadlines = tasks_qs.filter(
            status__in=['To Do', 'In Progress'],
            due_date__gte=today
        ).only('id', 'title', 'due_date', 'priority', 'status', 'project_id').order_by('due_date', '-priority')[:5]
        
        next_deadlines_data = [
            {
                'id': str(t.id), 
                'title': t.title, 
                'due_date': t.due_date.isoformat() if t.due_date else None, 
                'priority': t.priority,
                'status': t.status,
                'project_id': str(t.project_id) if t.project_id else None
            } 
            for t in next_deadlines
        ]

        # Personal Velocity
        velocity_trend = DashboardService._calculate_velocity(tasks_qs, date_from, date_to)

        # Calculate Productivity Score
        total = task_stats['total']
        completed = task_stats['completed']
        overdue = task_stats['overdue']
        productivity_score = 75  # Default
        if total > 0:
            completion_rate = (completed / total) * 100
            overdue_penalty = (overdue / total) * 20 if overdue > 0 else 0
            productivity_score = max(0, min(100, completion_rate - overdue_penalty))

        return {
            'total_projects': project_stats['total'],
            'active_projects': project_stats['active'],
            'total_tasks': task_stats['total'],
            'completed_tasks': task_stats['completed'],
            'overdue_tasks': task_stats['overdue'],
            'my_overdue_count': task_stats['overdue'],
            'high_priority_overdue': task_stats['high_priority_overdue'],
            'total_users': 0, 
            'active_users': 0,
            'task_status_distribution': DashboardService._get_task_status_distribution(tasks_qs.only('status')),
            'task_trend': DashboardService._get_task_trends(tasks_qs.only('created_at', 'completed_date', 'status'), date_from, date_to),
            'project_activity': DashboardService._get_project_activity(projects_qs.only('name', 'id'), user),
            'recent_activity': DashboardService._get_recent_activity(tasks_qs.select_related('project', 'created_by').only('title', 'created_at', 'project__name', 'created_by__username')),
            'next_deadlines': next_deadlines_data,
            'velocity_trend': velocity_trend,
            'productivity_score': round(productivity_score, 1)
        }

    @staticmethod
    def _calculate_velocity(queryset, date_from, date_to):
        velocity = []
        if date_from and date_to:
            completed = queryset.filter(
                status='Completed',
                completed_date__gte=date_from,
                completed_date__lte=date_to
            ).values('completed_date').annotate(
                count=Count('id')
            ).order_by('completed_date')
            
            comp_map = {item['completed_date']: item['count'] for item in completed}
            delta = (date_to - date_from).days
            for i in range(delta + 1):
                date = date_from + timedelta(days=i)
                velocity.append({
                    'date': date.isoformat(),
                    'count': comp_map.get(date, 0)
                })
        return velocity

    @staticmethod
    def _get_task_status_distribution(queryset):
        """
        Get task status distribution with meaningful ordering.
        Only includes statuses that have at least one task.
        Ordered by workflow: To Do -> In Progress -> Completed -> Blocked
        """
        # Get actual counts from database
        dist = queryset.values('status').annotate(count=Count('id')).order_by('status')
        
        # Define meaningful status order (workflow order)
        status_order = ['To Do', 'In Progress', 'Blocked', 'Completed']
        
        # Create a map of status to count, only including statuses with tasks
        status_map = {}
        for item in dist:
            if item['count'] > 0:  # Only include statuses with tasks
                status_map[item['status']] = item['count']
        
        # Sort by the defined order, then by count (descending) for statuses not in order
        def sort_key(item):
            status = item['status']
            try:
                order_index = status_order.index(status)
            except ValueError:
                order_index = len(status_order)  # Put unknown statuses at the end
            return (order_index, -item['count'])  # Negative count for descending
        
        # Convert to list and sort
        result = [{'status': s, 'count': c} for s, c in status_map.items()]
        result.sort(key=sort_key)
        
        return result

    @staticmethod
    def _get_project_activity(queryset, user):
        """
        Get project activity statistics.
        Queryset is already filtered based on user role.
        """
        activity = queryset.annotate(task_count=Count('tasks')).values('id', 'name', 'task_count').order_by('-task_count')[:5]
        return [
            {
                'id': str(p['id']), 
                'name': p['name'], 
                'project_name': p['name'],  # Support both for compatibility
                'task_count': p['task_count']
            } 
            for p in activity
        ]

    @staticmethod
    def _get_task_trends(queryset, date_from, date_to):
        # Database-level grouping using TruncDate
        created_data = queryset.filter(
            created_at__date__gte=date_from,
            created_at__date__lte=date_to
        ).annotate(date=TruncDate('created_at')).values('date').annotate(count=Count('id')).values_list('date', 'count')
        
        completed_data = queryset.filter(
            completed_date__gte=date_from,
            completed_date__lte=date_to,
            status='Completed'
        ).annotate(date=TruncDate('completed_date')).values('date').annotate(count=Count('id')).values_list('date', 'count')

        # Convert to dictionary for easy lookup
        created_dict = {d: c for d, c in created_data}
        completed_dict = {d: c for d, c in completed_data}

        trends = []
        current_date = date_from
        while current_date <= date_to:
            trends.append({
                'date': current_date.isoformat(),
                'created': created_dict.get(current_date, 0),
                'completed': completed_dict.get(current_date, 0)
            })
            current_date += timedelta(days=1)
        
        return trends

    @staticmethod
    def _get_recent_activity(queryset):
        recent_tasks = queryset.select_related('project', 'created_by').order_by('-created_at')[:5]
        return [
            {
                'type': 'task_created',
                'description': f"Task '{task.title}' created in project '{task.project.name if task.project else 'Unknown'}'",
                'user_name': task.created_by.username if task.created_by else 'System',
                'time_ago': DashboardService._calculate_time_ago(task.created_at),
                'timestamp': task.created_at.isoformat() if task.created_at else None
            }
            for task in recent_tasks
        ]

    @staticmethod
    def _calculate_time_ago(timestamp):
        now = timezone.now()
        diff = now - timestamp
        
        if diff.days > 0:
            return f"{diff.days} days ago"
        elif diff.seconds >= 3600:
            return f"{diff.seconds // 3600} hours ago"
        elif diff.seconds >= 60:
            return f"{diff.seconds // 60} minutes ago"
        else:
            return "Just now"
