"""
Authentication Serializers
Handles serialization for user registration, email verification, and password reset.
"""
import logging

# Django imports
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode

# Django REST Framework imports
from rest_framework import serializers

# Local imports
from ..models import User

logger = logging.getLogger(__name__)


class UserRegistrationSerializer(serializers.ModelSerializer):
    """Serializer for user registration."""
    password = serializers.CharField(write_only=True, required=True)
    password2 = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = ('email', 'password', 'password2')
        extra_kwargs = {
            'email': {'required': True}
        }

    def validate(self, attrs):
        errors = {}
        
        # Password validation
        if attrs['password'] != attrs['password2']:
            errors['password'] = "Passwords do not match."
            errors['code'] = "password_mismatch"
        
        # Email validation
        if User.objects.filter(email=attrs['email']).exists():
            errors['email'] = "This email is already registered."
            errors['code'] = "email_registered"
        
        # Password strength
        try:
            validate_password(attrs['password'])
        except DjangoValidationError as e:
            errors['password'] = list(e.messages)
            errors['code'] = "weak_password"
        
        if errors:
            raise serializers.ValidationError(errors)
        
        return attrs


class ResendVerificationSerializer(serializers.Serializer):
    """Serializer for resending email verification."""
    email = serializers.EmailField()

    def validate_email(self, value):
        try:
            user = User.objects.get(email=value)
            if user.is_verified:
                raise serializers.ValidationError("Email is already verified")
            return value
        except User.DoesNotExist:
            raise serializers.ValidationError("User with this email does not exist")
        except Exception as e:
            logger.error(f"Unexpected error in ResendVerificationSerializer: {str(e)}")
            raise serializers.ValidationError(f"An unexpected error occurred during validation. {str(e)}")


class EmailVerificationSerializer(serializers.Serializer):
    """Serializer for email verification."""
    token = serializers.CharField(max_length=555)
    uidb64 = serializers.CharField(max_length=255)

    def validate(self, attrs):
        try:
            uid = force_str(urlsafe_base64_decode(attrs['uidb64']))
            user = User.objects.get(id=uid)
            if not default_token_generator.check_token(user, attrs['token']):
                raise serializers.ValidationError("Token is invalid or expired")
            attrs['user'] = user
            return attrs
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            raise serializers.ValidationError("Invalid user ID or token")
        except Exception as e:
            logger.error(f"Unexpected error in EmailVerificationSerializer: {str(e)}")
            raise serializers.ValidationError("An unexpected error occurred during validation.")


class PasswordResetRequestSerializer(serializers.Serializer):
    """Serializer for password reset request."""
    email = serializers.EmailField()

    def validate_email(self, value):
        try:
            if not User.objects.filter(email=value).exists():
                raise serializers.ValidationError("No user found with this email address")
            return value
        except Exception as e:
            logger.error(f"Unexpected error in PasswordResetRequestSerializer: {str(e)}")
            raise serializers.ValidationError("An unexpected error occurred during validation.")


class SetNewPasswordSerializer(serializers.Serializer):
    """Serializer for setting new password after reset."""
    password = serializers.CharField(
        write_only=True,
        required=True,
        validators=[validate_password],
        style={'input_type': 'password'}
    )
    password2 = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'}
    )
    token = serializers.CharField(write_only=True)
    uidb64 = serializers.CharField(write_only=True)

    def validate(self, attrs):
        try:
            uid = force_str(urlsafe_base64_decode(attrs['uidb64']))
            user = User.objects.get(id=uid)
            if not default_token_generator.check_token(user, attrs['token']):
                raise serializers.ValidationError("Token is invalid or expired")
            if attrs['password'] != attrs['password2']:
                raise serializers.ValidationError("Passwords do not match.")
            attrs['user'] = user
            return attrs
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            raise serializers.ValidationError("Invalid user ID or token")
        except Exception as e:
            logger.error(f"Unexpected error in SetNewPasswordSerializer: {str(e)}")
            raise serializers.ValidationError("An unexpected error occurred during validation.")





