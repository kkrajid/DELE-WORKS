"""
Custom Exception Handler
Provides consistent error responses across the API.
"""
import logging

# Django REST Framework imports
from rest_framework import status, exceptions as rest_framework_exceptions
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)

def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)
    
    if response is None:
        logger.error(f"Unhandled exception: {str(exc)}")
        return Response(
            {"error": "An unexpected error occurred.", "code": "server_error"},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )
    
    # Customize specific exception types
    if isinstance(exc, rest_framework_exceptions.ValidationError):
        return Response(
            {"error": str(exc), "code": "validation_error"},
            status=response.status_code
        )
    elif isinstance(exc, rest_framework_exceptions.AuthenticationFailed):
        return Response(
            {"error": "Invalid credentials", "code": "authentication_failed"},
            status=response.status_code
        )
    elif isinstance(exc, rest_framework_exceptions.NotFound):
        return Response(
            {"error": str(exc), "code": "not_found"},
            status=response.status_code
        )
    
    return response