import os
from django.core.wsgi import get_wsgi_application

# Set to 'dev' settings for local development
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.dev')
# os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings.prod')


application = get_wsgi_application()

