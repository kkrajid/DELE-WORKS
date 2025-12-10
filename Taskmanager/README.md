# TaskManager

TaskManager is a Django-based project management and task tracking application with a RESTful API. It allows users to manage projects, assign tasks, track progress, and generate reports, with role-based access control and email verification.



## Features

- **User Management**: Register, login, email verification, password reset, and role-based access (SuperAdmin, Admin, User)
- **Project Management**: Create, update, and manage projects with member assignments
- **Task Management**: Assign tasks, track status, and mark tasks as completed
- **Task Reports**: Log work hours and generate summaries for tasks
- **Dashboard**: View project and task statistics, including overdue tasks and task trends
- **Notifications**: Email notifications for project assignments and task updates
- **Security**: JWT authentication, email verification, login attempt tracking, and throttling for sensitive endpoints

## Tech Stack

- **Backend**: Django, Django REST Framework
- **Database**: PostgreSQL (configurable)
- **Authentication**: Simple JWT
- **Email**: Django's email system for verification and notifications
- **Logging**: Integrated logging for debugging and monitoring
- **Frontend Integration**: Configurable frontend URL for redirects

## Installation

### Clone the Repository

```bash
git clone https://github.com/kkrajid/Taskmanager.git
cd Taskmanager
```

### Set Up a Virtual Environment

```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

### Install Dependencies

```bash
pip install -r requirements.txt
```

### Set Up the Database

1. Ensure PostgreSQL is installed and running
2. Create a database:
   ```sql
   CREATE DATABASE taskmanager;
   ```
3. Update database settings in `config/settings/dev.py` if needed

### Apply Migrations

```bash
python manage.py migrate 
```

### Create a Superuser

```bash
python manage.py createsuperuser 
```

## Configuration

### Environment Variables

Create a `.env` file in the project root or update `config/settings/dev.py` with the following:

```
SECRET_KEY=your-secret-key
DEBUG=True
DATABASE_URL=postgres://user:password@localhost:5432/taskmanager
DEFAULT_FROM_EMAIL=your-email@example.com
EMAIL_HOST=smtp.example.com
EMAIL_PORT=587
EMAIL_HOST_USER=your-email@example.com
EMAIL_HOST_PASSWORD=your-email-password
FRONTEND_URL=http://localhost:5173
```

### Email Setup

Configure email settings for verification and password reset emails. For testing, you can use a service like Mailtrap or set `EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'` for console output.

## Step-by-Step Guide

Follow these steps to set up, configure, and start using TaskManager:

1. **Clone the Repository**
   ```bash
   git clone https://github.com/kkrajid/Taskmanager.git
   cd Taskmanager
   ```

2. **Set Up Virtual Environment**
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install Dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure the Database**
   - Install PostgreSQL and create a database:
     ```sql
     CREATE DATABASE taskmanager;
     ```
   - Edit `config/settings/dev.py` or create a `.env` file with database details

5. **Apply Database Migrations**
   ```bash
   python manage.py migrate --settings=config.settings.dev
   ```

6. **Create a Superuser**
   ```bash
   python manage.py createsuperuser --settings=config.settings.dev
   ```

7. **Configure Email Settings**
   - Add email settings to `.env` or `config/settings/dev.py`:
     ```
     DEFAULT_FROM_EMAIL=your-email@example.com
     EMAIL_HOST=smtp.example.com
     EMAIL_PORT=587
     EMAIL_HOST_USER=your-email@example.com
     EMAIL_HOST_PASSWORD=your-email-password
     ```
   - For testing, use `EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'`

8. **Run the Development Server**
   ```bash
   python manage.py runserver --settings=config.settings.dev
   ```
   Access the API at http://localhost:8000/api/v1/

9. **Register a User**
   ```bash
   curl -X POST http://localhost:8000/api/v1/auth/register/ \
   -H "Content-Type: application/json" \
   -d '{"username": "testuser", "email": "test@example.com", "password": "securepassword123", "password2": "securepassword123"}'
   ```
   Check your email (or console if using console backend) for a verification link

10. **Log In and Explore**
    ```bash
    curl -X POST http://localhost:8000/api/v1/auth/login/ \
    -H "Content-Type: application/json" \
    -d '{"email": "testuser@gmail.com", "password": "securepassword123"}'
    ```
    Use the access token to access protected endpoints, like `GET /dashboard/`

## Running the Application

Start the development server:

```bash
python manage.py runserver --settings=config.settings.dev
```

The API will be available at http://localhost:8000/api/v1/

## API Endpoints

The API is organized under `/api/v1/`. Key endpoints include:

### Authentication

- `POST /auth/login/`: Obtain JWT tokens
- `POST /auth/refresh/`: Refresh JWT tokens
- `POST /auth/register/`: Register a new user
- `GET /auth/verify-email/<uidb64>/<token>/`: Verify email
- `POST /auth/password-reset/`: Request password reset
- `POST /auth/password-reset-confirm/`: Set new password

### Users

- `GET /users/`: List users (SuperAdmin only)
- `POST /users/<id>/deactivate/`: Deactivate user (SuperAdmin only)
- `POST /users/<id>/change_role/`: Change user role (SuperAdmin only)

### Projects

- `GET /projects/`: List projects
- `POST /projects/`: Create project (Admin+)
- `POST /projects/<id>/add_member/`: Add member (Admin+)
- `GET /projects/<id>/stats/`: Project statistics

### Tasks

- `GET /tasks/`: List tasks
- `POST /tasks/`: Create task (Admin+)
- `POST /tasks/<id>/change_status/`: Update task status
- `GET /tasks/<id>/reports/`: List task reports

### Task Reports

- `GET /task-reports/`: List task reports
- `GET /task-reports/summary/`: Task report summary

### Dashboard

- `GET /dashboard/`: User-specific dashboard with stats

### Login Attempts

- `GET /login-attempts/`: View login attempts (SuperAdmin only)

## Authentication

- Uses Simple JWT for token-based authentication
- Tokens are required for protected endpoints (`Authorization: Bearer <access_token>`)
- Refresh tokens can be used to obtain new access tokens

## Permissions

- **SuperAdmin**: Full access to all endpoints and user management
- **Admin**: Manage projects and tasks they created or are members of
- **User**: View and manage their assigned tasks and reports
- **IsVerified**: Ensures users have verified their email before accessing protected endpoints

## Throttling

- **LoginRateThrottle**: Limits login attempts to prevent brute force attacks
- **ResendVerificationThrottle**: Limits email verification resends (3/hour)
- **PasswordResetThrottle**: Limits password reset requests (3/hour)
- **APIUserRateThrottle**: General API usage limit (1000/day)

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit changes (`git commit -m "Add your feature"`)
4. Push to the branch (`git push origin feature/your-feature`)
5. Open a pull request

## License

This project is licensed under the MIT License. See the LICENSE file for details.
