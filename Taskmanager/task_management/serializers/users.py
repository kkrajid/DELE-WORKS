"""
User Serializers
Handles serialization for user management.
"""
import logging

# Django imports
from django.contrib.auth.password_validation import validate_password

# Django REST Framework imports
from rest_framework import serializers

# Local imports
from ..models import User

logger = logging.getLogger(__name__)


class UserSerializer(serializers.ModelSerializer):
    """Serializer for user model."""
    password = serializers.CharField(
        write_only=True,
        required=False,
        validators=[validate_password],
        style={'input_type': 'password'}
    )

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'role', 'password', 'date_joined', 'last_login', 'is_active')
        read_only_fields = ('id', 'date_joined', 'last_login')

    def validate_role(self, value):
        try:
            if not self.context['request'].user.is_authenticated or self.context['request'].user.role != 'SuperAdmin':
                raise serializers.ValidationError("Only SuperAdmin can set the role field.")
            if value not in dict(User.ROLE_CHOICES).keys():
                raise serializers.ValidationError("Invalid role.")
            return value
        except Exception as e:
            logger.error(f"Unexpected error in UserSerializer validate_role: {str(e)}")
            raise serializers.ValidationError("An unexpected error occurred during validation.")

    def create(self, validated_data):
        try:
            password = validated_data.pop('password', None)
            role = validated_data.pop('role', 'User')
            user = User(**validated_data)
            if password:
                user.set_password(password)
            user.role = role
            user.save()
            return user
        except Exception as e:
            logger.error(f"Unexpected error in UserSerializer create: {str(e)}")
            raise serializers.ValidationError("Failed to create user.")

    def update(self, instance, validated_data):
        try:
            request_user = self.context['request'].user
            password = validated_data.pop('password', None)
            role = validated_data.pop('role', instance.role)
            
            # Regular users can only update username and email (not role, is_active, etc.)
            if request_user.role == 'SuperAdmin':
                # SuperAdmin can update everything
                for attr, value in validated_data.items():
                    setattr(instance, attr, value)
                instance.role = role
            elif request_user == instance:
                # Users can update their own username and email only
                if 'username' in validated_data:
                    instance.username = validated_data['username']
                if 'email' in validated_data:
                    instance.email = validated_data['email']
                # Don't allow users to change role, is_active, etc.
                if 'role' in validated_data or 'is_active' in validated_data:
                    raise serializers.ValidationError("You cannot change your role or active status.")
            else:
                # Admin can update other users (but not role - that's SuperAdmin only)
                for attr, value in validated_data.items():
                    if attr not in ['role']:  # Admin cannot change roles
                        setattr(instance, attr, value)
            
            if password:
                instance.set_password(password)
            
            instance.save()
            return instance
        except Exception as e:
            logger.error(f"Unexpected error in UserSerializer update: {str(e)}")
            raise serializers.ValidationError("Failed to update user.")

