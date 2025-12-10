"""
Task Management Models
Defines all database models for users, projects, tasks, epics, sprints, and reports.
"""
import uuid
import logging
from django.conf import settings
from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.contrib.auth.tokens import PasswordResetTokenGenerator, default_token_generator
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.core.validators import MinValueValidator, MaxValueValidator
from django.db import models
from django.db.models import Q, Count, Sum
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.encoding import force_str, force_bytes
from django.utils.html import strip_tags
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode

logger = logging.getLogger(__name__)

class EmailVerificationTokenGenerator(PasswordResetTokenGenerator):
    def _make_hash_value(self, user, timestamp):
        return f"{user.pk}{timestamp}{user.is_verified}"

email_verification_token = EmailVerificationTokenGenerator()

class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('Users must have an email address')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_verified', True)
        extra_fields.setdefault('role', 'SuperAdmin')
        return self.create_user(email, password, **extra_fields)

class User(AbstractBaseUser, PermissionsMixin):
    ROLE_CHOICES = [
        ('SuperAdmin', 'Super Admin'),
        ('Admin', 'Admin'),
        ('User', 'Regular User'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(unique=True)
    username = models.CharField(max_length=150, unique=True, blank=True)  # Will be auto-generated
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='User')
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    is_verified = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)
    last_login = models.DateTimeField(null=True, blank=True)
    last_login_ip = models.GenericIPAddressField(null=True, blank=True)
    failed_login_attempts = models.IntegerField(default=0)
    last_failed_login = models.DateTimeField(null=True, blank=True)

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []

    objects = UserManager()

    def save(self, *args, **kwargs):
        """Save user with auto-generated username if needed."""
        if not self.username:
            # Generate username from email (everything before @)
            base_username = self.email.split('@')[0]
            self.username = base_username
            # Ensure username is unique (exclude current instance if updating)
            counter = 1
            queryset = User.objects.filter(username=self.username)
            if self.pk:
                queryset = queryset.exclude(pk=self.pk)
            while queryset.exists():
                self.username = f"{base_username}{counter}"
                queryset = User.objects.filter(username=self.username)
                if self.pk:
                    queryset = queryset.exclude(pk=self.pk)
                counter += 1
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.username} ({self.role})"

    def send_verification_email(self, request):
        try:
            # Fix: Use default_token_generator consistently
            token = default_token_generator.make_token(self)
            encoded_uid = urlsafe_base64_encode(force_bytes(self.id))
            
            verification_url = f"{settings.FRONTEND_URL}/verify-email/{encoded_uid}/{token}"
            
            subject = "Verify Your Email Address"
            html_message = render_to_string('email_verification.html', {
                'user': self,
                'verification_url': verification_url,
                'expiry_hours': 24 * 7  # 7 days
            })
            plain_message = strip_tags(html_message)
            send_mail(
                subject,
                plain_message,
                settings.DEFAULT_FROM_EMAIL,
                [self.email],
                html_message=html_message,
                fail_silently=False,
            )
            return True
        except Exception as e:
            logger.error(f"Failed to send verification email to {self.email}: {str(e)}")
            return False
class LoginAttempt(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True)
    ip_address = models.GenericIPAddressField()
    user_agent = models.TextField()
    timestamp = models.DateTimeField(auto_now_add=True)
    successful = models.BooleanField(default=False)
    device_type = models.CharField(max_length=50, blank=True, null=True)
    country = models.CharField(max_length=100, blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)

    class Meta:
        ordering = ['-timestamp']
        indexes = [
            models.Index(fields=['user']),
            models.Index(fields=['ip_address']),
            models.Index(fields=['successful']),
            models.Index(fields=['timestamp']),
        ]

    def __str__(self):
        return f"{'Successful' if self.successful else 'Failed'} login attempt for {self.user.email if self.user else 'unknown user'}"
    
class Project(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    start_date = models.DateField()
    end_date = models.DateField()
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name='created_projects')
    members = models.ManyToManyField(User, related_name='projects')
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['-created_at']),
            models.Index(fields=['is_active', '-created_at']),
            models.Index(fields=['created_by']),
            models.Index(fields=['start_date']),
            models.Index(fields=['end_date']),
        ]
        constraints = [
            models.CheckConstraint(
                check=models.Q(end_date__gte=models.F('start_date')),
                name="end_date_after_start_date"
            )
        ]

    def clean(self):
        try:
            if self.end_date < self.start_date:
                raise ValidationError({"error": "End date must be after start date", "code": "invalid_dates"})
        except Exception as e:
            logger.error(f"Unexpected error in Project model clean: {str(e)}")
            raise ValidationError({"error": "An unexpected error occurred while validating project.", "code": "server_error"})

    def save(self, *args, **kwargs):
        try:
            self.full_clean()
            super().save(*args, **kwargs)
        except Exception as e:
            logger.error(f"Unexpected error saving Project model: {str(e)}")
            raise ValidationError({"error": "Failed to save project.", "code": "server_error"})

    def __str__(self):
        return self.name

class Epic(models.Model):
    """Epic model for grouping related tasks"""
    STATUS_CHOICES = [
        ('To Do', 'To Do'),
        ('In Progress', 'In Progress'),
        ('Completed', 'Completed'),
        ('Cancelled', 'Cancelled'),
    ]
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='epics')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='To Do')
    color = models.CharField(max_length=7, default='#1976d2')  # Hex color code
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name='created_epics')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['project', '-created_at']),
            models.Index(fields=['status']),
        ]
    
    def clean(self):
        """Validate epic dates are within project dates."""
        try:
            if self.start_date and self.end_date:
                if self.end_date < self.start_date:
                    raise ValidationError({"error": "Epic end date must be after start date", "code": "invalid_dates"})
                if self.start_date < self.project.start_date or self.end_date > self.project.end_date:
                    raise ValidationError({"error": "Epic dates must be within project dates", "code": "invalid_epic_dates"})
            elif self.start_date and self.start_date < self.project.start_date:
                raise ValidationError({"error": "Epic start date must be within project dates", "code": "invalid_epic_dates"})
            elif self.end_date and self.end_date > self.project.end_date:
                raise ValidationError({"error": "Epic end date must be within project dates", "code": "invalid_epic_dates"})
        except ValidationError:
            raise
        except Exception as e:
            logger.error(f"Unexpected error in Epic model clean: {str(e)}")
            raise ValidationError({"error": "An unexpected error occurred while validating epic.", "code": "server_error"})
    
    def save(self, *args, **kwargs):
        """Save epic with validation."""
        try:
            self.full_clean()
            super().save(*args, **kwargs)
        except Exception as e:
            logger.error(f"Unexpected error saving Epic model: {str(e)}")
            raise ValidationError({"error": "Failed to save epic.", "code": "server_error"})
    
    def __str__(self):
        return f"{self.title} ({self.project.name})"
    
    @property
    def progress(self):
        """Calculate epic progress based on completed tasks"""
        total_tasks = self.tasks.count()
        if total_tasks == 0:
            return 0
        completed_tasks = self.tasks.filter(status='Completed').count()
        return round((completed_tasks / total_tasks) * 100, 1)

class Sprint(models.Model):
    """Sprint model for Agile/Scrum sprint management"""
    STATUS_CHOICES = [
        ('planned', 'Planned'),
        ('active', 'Active'),
        ('completed', 'Completed'),
    ]
    
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    name = models.CharField(max_length=200)
    goal = models.TextField(blank=True)
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='sprints')
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='planned')
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name='created_sprints')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-start_date']
        indexes = [
            models.Index(fields=['project', '-start_date']),
            models.Index(fields=['status']),
        ]
        constraints = [
            models.CheckConstraint(
                check=models.Q(end_date__gte=models.F('start_date')),
                name="sprint_end_date_after_start_date"
            )
        ]
    
    def clean(self):
        """Validate sprint dates are within project dates."""
        try:
            if self.end_date < self.start_date:
                raise ValidationError({"error": "Sprint end date must be after start date", "code": "invalid_dates"})
            if self.start_date < self.project.start_date or self.end_date > self.project.end_date:
                raise ValidationError({"error": "Sprint dates must be within project dates", "code": "invalid_sprint_dates"})
        except ValidationError:
            raise
        except Exception as e:
            logger.error(f"Unexpected error in Sprint model clean: {str(e)}")
            raise ValidationError({"error": "An unexpected error occurred while validating sprint.", "code": "server_error"})
    
    def save(self, *args, **kwargs):
        """Save sprint with validation."""
        try:
            self.full_clean()
            super().save(*args, **kwargs)
        except Exception as e:
            logger.error(f"Unexpected error saving Sprint model: {str(e)}")
            raise ValidationError({"error": "Failed to save sprint.", "code": "server_error"})
    
    def __str__(self):
        return f"{self.name} ({self.project.name})"
    
    @property
    def total_points(self):
        """Calculate total story points in sprint"""
        return self.tasks.aggregate(total=Sum('story_points'))['total'] or 0
    
    @property
    def completed_points(self):
        """Calculate completed story points"""
        return self.tasks.filter(status='Completed').aggregate(total=Sum('story_points'))['total'] or 0
    
    @property
    def velocity(self):
        """Calculate sprint velocity (completed points)"""
        return self.completed_points

class Task(models.Model):
    STATUS_CHOICES = [
        ('To Do', 'To Do'),
        ('In Progress', 'In Progress'),
        ('Completed', 'Completed'),
        ('Blocked', 'Blocked'),
    ]
    PRIORITY_CHOICES = [
        (1, 'Low'),
        (2, 'Medium'),
        (3, 'High'),
        (4, 'Critical'),
    ]
    
    TASK_TYPE_CHOICES = [
        ('story', 'Story'),
        ('bug', 'Bug'),
        ('task', 'Task'),
        ('subtask', 'Sub-task'),
    ]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    project = models.ForeignKey(Project, on_delete=models.CASCADE, related_name='tasks')
    assigned_to = models.ForeignKey(User, on_delete=models.PROTECT, related_name='assigned_tasks')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='To Do')
    priority = models.IntegerField(choices=PRIORITY_CHOICES, default=2)
    due_date = models.DateField()
    completed_date = models.DateField(null=True, blank=True)
    created_by = models.ForeignKey(User, on_delete=models.PROTECT, related_name='created_tasks')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    # Agile/Scrum fields
    epic = models.ForeignKey(Epic, on_delete=models.SET_NULL, null=True, blank=True, related_name='tasks')
    sprint = models.ForeignKey(Sprint, on_delete=models.SET_NULL, null=True, blank=True, related_name='tasks')
    story_points = models.IntegerField(null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(100)])
    task_type = models.CharField(max_length=20, choices=TASK_TYPE_CHOICES, default='task')

    class Meta:
        ordering = ['-priority', 'due_date']
        indexes = [
            models.Index(fields=['-created_at']),
            models.Index(fields=['status', 'due_date']),
            models.Index(fields=['assigned_to', 'status']),
            models.Index(fields=['project', '-created_at']),
            models.Index(fields=['priority', 'due_date']),
            models.Index(fields=['status', '-created_at']),
            models.Index(fields=['completed_date']),
        ]

    def clean(self):
        """Validate task relationships and dates."""
        try:
            # Validate due date is within project dates
            if not (self.project.start_date <= self.due_date <= self.project.end_date):
                raise ValidationError({"error": "Task due date must be within the project's start and end dates.", "code": "invalid_due_date"})
            
            # Validate assigned user is a project member
            if self.assigned_to not in self.project.members.all():
                raise ValidationError({"error": "Assigned user must be a member of the project.", "code": "invalid_assignee"})
            
            # Validate epic belongs to same project
            if self.epic and self.epic.project != self.project:
                raise ValidationError({"error": "Epic must belong to the same project as the task.", "code": "invalid_epic"})
            
            # Validate sprint belongs to same project
            if self.sprint and self.sprint.project != self.project:
                raise ValidationError({"error": "Sprint must belong to the same project as the task.", "code": "invalid_sprint"})
            
            # Validate epic and sprint belong to same project if both are set
            if self.epic and self.sprint and self.epic.project != self.sprint.project:
                raise ValidationError({"error": "Epic and sprint must belong to the same project.", "code": "invalid_epic_sprint"})
                
        except ValidationError:
            raise
        except Exception as e:
            logger.error(f"Unexpected error in Task model clean: {str(e)}")
            raise ValidationError({"error": "An unexpected error occurred while validating task.", "code": "server_error"})

    def save(self, *args, **kwargs):
        try:
            self.full_clean()
            if self.status == 'Completed' and not self.completed_date:
                self.completed_date = timezone.now().date()
            super().save(*args, **kwargs)
        except Exception as e:
            logger.error(f"Unexpected error saving Task model: {str(e)}")
            raise ValidationError({"error": "Failed to save task.", "code": "server_error"})

class TaskReport(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    task = models.ForeignKey(Task, on_delete=models.CASCADE, related_name='reports')
    user = models.ForeignKey(User, on_delete=models.PROTECT)
    report_text = models.TextField()
    worked_hours = models.DecimalField(
        max_digits=5, 
        decimal_places=2,
        validators=[MinValueValidator(0.1), MaxValueValidator(24)]
    )
    report_date = models.DateField(default=timezone.now)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-report_date']
        constraints = [
            models.UniqueConstraint(
                fields=['task', 'report_date'],
                name='unique_daily_task_report'
            ),
            models.CheckConstraint(
                check=models.Q(report_date__lte=timezone.now().date()),
                name="report_date_not_in_future"
            )
        ]

    def clean(self):
        try:
            if self.report_date > timezone.now().date():
                raise ValidationError({"error": "Report date cannot be in the future", "code": "invalid_report_date"})
            daily_hours = TaskReport.objects.filter(
                user=self.user,
                report_date=self.report_date
            ).exclude(id=self.id).aggregate(
                total=Sum('worked_hours')
            )['total'] or 0
            if daily_hours + self.worked_hours > 24:
                raise ValidationError({"error": "Total hours for day cannot exceed 24", "code": "hours_exceeded"})
        except Exception as e:
            logger.error(f"Unexpected error in TaskReport model clean: {str(e)}")
            raise ValidationError({"error": "An unexpected error occurred while validating task report.", "code": "server_error"})

    def save(self, *args, **kwargs):
        try:
            self.full_clean()
            super().save(*args, **kwargs)
        except Exception as e:
            logger.error(f"Unexpected error saving TaskReport model: {str(e)}")
            raise ValidationError({"error": "Failed to save task report.", "code": "server_error"})