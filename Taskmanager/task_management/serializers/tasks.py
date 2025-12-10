"""
Task Serializers
Handles serialization for task management.
"""
import logging

# Django imports
from django.utils import timezone

# Django REST Framework imports
from rest_framework import serializers

# Local imports
from ..models import Task

logger = logging.getLogger(__name__)


class TaskSerializer(serializers.ModelSerializer):
    """Serializer for task model."""
    project_name = serializers.CharField(source='project.name', read_only=True)
    assigned_to_name = serializers.CharField(source='assigned_to.username', read_only=True)
    is_overdue = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = '__all__'
        read_only_fields = ('created_by', 'created_at', 'updated_at', 'is_overdue')

    def get_is_overdue(self, obj):
        return obj.due_date < timezone.now().date() and obj.status != 'Completed'

    def validate(self, data):
        """Validate task relationships and dates."""
        try:
            project = data.get('project') or (self.instance.project if self.instance else None)
            due_date = data.get('due_date') or (self.instance.due_date if self.instance else None)
            epic = data.get('epic') or (self.instance.epic if self.instance else None)
            sprint = data.get('sprint') or (self.instance.sprint if self.instance else None)
            assigned_to = data.get('assigned_to') or (self.instance.assigned_to if self.instance else None)
            
            if project and due_date:
                if not (project.start_date <= due_date <= project.end_date):
                    raise serializers.ValidationError("Due date must be within project dates")
            
            if project and assigned_to:
                if assigned_to not in project.members.all():
                    raise serializers.ValidationError("Assigned user must be a member of the project")
            
            if project and epic:
                if epic.project != project:
                    raise serializers.ValidationError("Epic must belong to the same project as the task")
            
            if project and sprint:
                if sprint.project != project:
                    raise serializers.ValidationError("Sprint must belong to the same project as the task")
            
            if epic and sprint:
                if epic.project != sprint.project:
                    raise serializers.ValidationError("Epic and sprint must belong to the same project")
            
            return data
        except serializers.ValidationError:
            raise
        except Exception as e:
            logger.error(f"Unexpected error in TaskSerializer validate: {str(e)}")
            raise serializers.ValidationError("An unexpected error occurred during validation.")

