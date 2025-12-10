"""
Epic Serializers
Handles serialization for epic management.
"""
import logging

from rest_framework import serializers

from ..models import Epic

logger = logging.getLogger(__name__)


class EpicSerializer(serializers.ModelSerializer):
    """Serializer for Epic model."""
    created_by_username = serializers.CharField(source='created_by.username', read_only=True)
    project_name = serializers.CharField(source='project.name', read_only=True)
    tasks_count = serializers.SerializerMethodField()
    completed_tasks = serializers.SerializerMethodField()
    progress = serializers.ReadOnlyField()
    
    class Meta:
        model = Epic
        fields = ['id', 'title', 'description', 'project', 'project_name', 'status', 'color', 
                  'start_date', 'end_date', 'created_by', 'created_by_username', 'created_at', 
                  'updated_at', 'tasks_count', 'completed_tasks', 'progress']
        read_only_fields = ['id', 'created_at', 'updated_at', 'created_by']
    
    def validate(self, data):
        """Validate epic dates are within project dates."""
        try:
            project = data.get('project') or (self.instance.project if self.instance else None)
            start_date = data.get('start_date') or (self.instance.start_date if self.instance else None)
            end_date = data.get('end_date') or (self.instance.end_date if self.instance else None)
            
            if project:
                if start_date and end_date:
                    if end_date < start_date:
                        raise serializers.ValidationError("Epic end date must be after start date")
                    if start_date < project.start_date or end_date > project.end_date:
                        raise serializers.ValidationError("Epic dates must be within project dates")
                elif start_date and start_date < project.start_date:
                    raise serializers.ValidationError("Epic start date must be within project dates")
                elif end_date and end_date > project.end_date:
                    raise serializers.ValidationError("Epic end date must be within project dates")
            
            return data
        except serializers.ValidationError:
            raise
        except Exception as e:
            logger.error(f"Unexpected error in EpicSerializer validate: {str(e)}")
            raise serializers.ValidationError("An unexpected error occurred during validation.")
    
    def get_tasks_count(self, obj):
        # Use annotated count if available (from queryset optimization)
        return getattr(obj, 'tasks_count', obj.tasks.count())
    
    def get_completed_tasks(self, obj):
        # Use annotated count if available (from queryset optimization)
        return getattr(obj, 'completed_tasks', obj.tasks.filter(status='Completed').count())

