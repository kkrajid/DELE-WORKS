"""
Project Serializers
Handles serialization for project management.
"""
import logging

# Django REST Framework imports
from rest_framework import serializers

# Local imports
from ..models import Project, User

logger = logging.getLogger(__name__)


class ProjectSerializer(serializers.ModelSerializer):
    """Serializer for project model."""
    member_count = serializers.SerializerMethodField()
    task_count = serializers.SerializerMethodField()
    members = serializers.PrimaryKeyRelatedField(
        many=True,
        queryset=User.objects.all(),
        required=False,
        default=[]
    )

    class Meta:
        model = Project
        fields = '__all__'
        read_only_fields = ('created_by', 'created_at', 'updated_at', 'member_count', 'task_count')

    def get_member_count(self, obj):
        # Use annotated count if available (from queryset optimization)
        return getattr(obj, 'member_count', obj.members.count())

    def get_task_count(self, obj):
        # Use annotated count if available (from queryset optimization)
        return getattr(obj, 'task_count', obj.tasks.count())

    def validate(self, data):
        try:
            if 'start_date' in data and 'end_date' in data:
                if data['start_date'] > data['end_date']:
                    raise serializers.ValidationError("End date must be after start date")
            return data
        except Exception as e:
            logger.error(f"Unexpected error in ProjectSerializer validate: {str(e)}")
            raise serializers.ValidationError("An unexpected error occurred during validation.")

    def create(self, validated_data):
        try:
            members = validated_data.pop('members', [])
            project = Project.objects.create(**validated_data)
            project.members.set(members)
            project.members.add(validated_data['created_by'])
            return project
        except Exception as e:
            logger.error(f"Unexpected error in ProjectSerializer create: {str(e)}")
            raise serializers.ValidationError("Failed to create project.")

