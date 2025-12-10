"""
Rate Throttling
Defines custom throttling classes for API endpoints to prevent abuse.
"""
# Django REST Framework imports
from rest_framework.throttling import AnonRateThrottle, UserRateThrottle

class LoginRateThrottle(AnonRateThrottle):
    scope = 'login'

    def allow_request(self, request, view):
        if request.method == 'POST' and request.path == '/api/auth/login/':
            return super().allow_request(request, view)
        return True

class PasswordResetThrottle(AnonRateThrottle):
    scope = 'password_reset'
    rate = '3/hour'

class APIUserRateThrottle(UserRateThrottle):
    scope = 'api_user'
    rate = '1000/day'

class ResendVerificationThrottle(AnonRateThrottle):
    scope = 'resend_verification'
    rate = '3/hour'