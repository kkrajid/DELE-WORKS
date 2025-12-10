"""
Celery Tasks
Asynchronous tasks for login attempt logging and user updates.
"""
import logging

# Django imports
from django.contrib.auth import get_user_model
from django.utils import timezone

# Celery imports
from celery import shared_task

# Local imports
from .models import LoginAttempt

User = get_user_model()
logger = logging.getLogger(__name__)

@shared_task
def log_login_attempt_task(user_id, ip_address, user_agent, success):
    """
    Log login attempt asynchronously.
    """
    try:
        user = None
        if user_id:
            try:
                user = User.objects.get(id=user_id)
            except User.DoesNotExist:
                pass
        
        LoginAttempt.objects.create(
            user=user,
            ip_address=ip_address,
            user_agent=user_agent,
            successful=success
        )
    except Exception as e:
        logger.error(f"Error in log_login_attempt_task: {str(e)}")

@shared_task
def update_user_last_login_task(user_id, ip_address):
    """
    Update user's last login IP and time asynchronously.
    """
    try:
        user = User.objects.get(id=user_id)
        user.last_login_ip = ip_address
        user.last_login = timezone.now()
        user.save(update_fields=['last_login_ip', 'last_login'])
    except User.DoesNotExist:
        logger.error(f"User {user_id} not found for update_user_last_login_task")
    except Exception as e:
        logger.error(f"Error in update_user_last_login_task: {str(e)}")
