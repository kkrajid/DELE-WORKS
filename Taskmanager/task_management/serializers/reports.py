"""
Task Report Serializers
Handles serialization for task report management.
"""
import logging

# Django imports
from django.db.models import Sum
from django.utils import timezone

# Django REST Framework imports
from rest_framework import serializers

# Local imports
from ..models import TaskReport

logger = logging.getLogger(__name__)


class TaskReportSerializer(serializers.ModelSerializer):
    """Serializer for task report model."""
    task_title = serializers.CharField(source='task.title', read_only=True)
    user_name = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = TaskReport
        fields = '__all__'
        read_only_fields = ('user', 'created_at', 'updated_at', 'task_title', 'user_name')

    def validate(self, data):
        try:
            if 'report_date' in data and data['report_date'] > timezone.now().date():
                raise serializers.ValidationError("Report date cannot be in the future")
            
            user = self.context['request'].user
            report_date = data.get('report_date', getattr(self.instance, 'report_date', None))
            worked_hours = data.get('worked_hours', getattr(self.instance, 'worked_hours', 0))
            task = data.get('task', getattr(self.instance, 'task', None))

            if user.role == 'User' and task and task.assigned_to != user:
                raise serializers.ValidationError("You can only submit reports for tasks assigned to you")

            if report_date:
                reports = TaskReport.objects.filter(
                    user=user,
                    report_date=report_date
                )
                if self.instance:
                    reports = reports.exclude(id=self.instance.id)
                
                total_hours = reports.aggregate(total=Sum('worked_hours'))['total'] or 0
                if total_hours + worked_hours > 24:
                    raise serializers.ValidationError("Total hours for day cannot exceed 24")
            
            return data
        except Exception as e:
            logger.error(f"Unexpected error in TaskReportSerializer validate: {str(e)}")
            raise serializers.ValidationError("An unexpected error occurred during validation.")





