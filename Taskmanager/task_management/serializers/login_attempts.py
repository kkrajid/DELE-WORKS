"""
Login Attempt Serializers
Handles serialization for login attempt viewing.
"""
from rest_framework import serializers

from ..models import LoginAttempt


class LoginAttemptSerializer(serializers.ModelSerializer):
    """Serializer for login attempt model."""
    username = serializers.CharField(source='user.username', read_only=True, allow_null=True)
    user_email = serializers.CharField(source='user.email', read_only=True, allow_null=True)
    status = serializers.SerializerMethodField()
    
    def get_status(self, obj):
        return "success" if obj.successful else "failed"
    
    class Meta:
        model = LoginAttempt
        fields = ['id', 'username', 'user_email', 'ip_address', 'user_agent', 'timestamp', 'status', 'successful', 'device_type', 'country', 'city']



