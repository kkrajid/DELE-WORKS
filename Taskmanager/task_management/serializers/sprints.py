"""
Sprint Serializers
Handles serialization for sprint management.
"""
import logging

from rest_framework import serializers

from ..models import Sprint

logger = logging.getLogger(__name__)


class SprintSerializer(serializers.ModelSerializer):
    """Serializer for Sprint model."""
    created_by_username = serializers.CharField(source='created_by.username', read_only=True)
    project_name = serializers.CharField(source='project.name', read_only=True)
    tasks_count = serializers.SerializerMethodField()
    total_points = serializers.ReadOnlyField()
    completed_points = serializers.ReadOnlyField()
    velocity = serializers.ReadOnlyField()
    
    class Meta:
        model = Sprint
        fields = ['id', 'name', 'goal', 'project', 'project_name', 'start_date', 'end_date', 
                  'status', 'created_by', 'created_by_username', 'created_at', 'updated_at',
                  'tasks_count', 'total_points', 'completed_points', 'velocity']
        read_only_fields = ['id', 'created_at', 'updated_at', 'created_by']
    
    def validate(self, data):
        """Validate sprint dates are within project dates."""
        try:
            project = data.get('project') or (self.instance.project if self.instance else None)
            start_date = data.get('start_date') or (self.instance.start_date if self.instance else None)
            end_date = data.get('end_date') or (self.instance.end_date if self.instance else None)
            
            if project and start_date and end_date:
                if end_date < start_date:
                    raise serializers.ValidationError("Sprint end date must be after start date")
                if start_date < project.start_date or end_date > project.end_date:
                    raise serializers.ValidationError("Sprint dates must be within project dates")
            
            return data
        except serializers.ValidationError:
            raise
        except Exception as e:
            logger.error(f"Unexpected error in SprintSerializer validate: {str(e)}")
            raise serializers.ValidationError("An unexpected error occurred during validation.")
    
    def get_tasks_count(self, obj):
        # Use annotated count if available (from queryset optimization)
        return getattr(obj, 'tasks_count', obj.tasks.count())

