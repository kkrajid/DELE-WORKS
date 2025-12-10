# Authentication Flow Documentation

## Overview
This document describes the complete authentication flow in the frontend application.

## Components

### 1. Login Flow (`src/pages/Login.jsx`)
- **Auto-redirect**: If user is already authenticated, redirects to dashboard
- **Form submission**: Calls `authService.login(credentials)`
- **Token verification**: Verifies token is stored after login
- **Navigation**: Navigates to dashboard after successful login
- **Error handling**: Comprehensive error messages for different scenarios

### 2. Authentication Service (`src/services/api.js`)

#### Login Function
- Uses fresh axios instance (no interceptors) for login
- Stores token, expiry, and user data in localStorage
- Verifies token storage
- Returns response data

#### Request Interceptor
- Adds `Authorization: Bearer <token>` header to all requests
- Trims token to remove whitespace
- Logs requests in development mode

#### Response Interceptor
- Handles 401 errors (unauthorized)
- Excludes logout and login requests from 401 handling
- Clears localStorage on 401
- Redirects to login page
- Provides detailed error logging

### 3. Protected Routes (`src/App.jsx`)
- `ProtectedRoute` component checks authentication
- Uses `isAuthenticated()` from `src/shared/utils/auth.js`
- Redirects to login if not authenticated

### 4. Layout Component (`src/shared/layout/Layout.jsx`)
- Checks for token in localStorage
- Redirects to login if no token found
- Renders app layout if authenticated

### 5. Dashboard Page (`src/pages/DashboardPage.jsx`)
- Verifies token exists before making requests
- Uses React Query with token check
- Handles 401 errors gracefully
- Shows session expired message

## Token Storage
- **Key**: `access_token`
- **Location**: `localStorage`
- **Format**: Plain string (Knox token)
- **Header Format**: `Bearer <token>`

## Error Handling

### Login Errors
- Invalid credentials (401)
- Account locked (423)
- Account deactivated (403)
- Email not verified (403)
- Network errors
- Server errors (500)

### API Errors
- 401: Token invalid/expired → Clear storage, redirect to login
- Network errors: Show connection error message
- Other errors: Show appropriate error message

## Debugging

### Console Logs (Development Mode)
- `[API Request]`: Shows request details with token preview
- `[Login]`: Token storage confirmation
- `[401 Error]`: Detailed 401 error information
- `[Dashboard]`: Dashboard request details

### Common Issues

1. **Token not stored**
   - Check browser console for storage errors
   - Verify localStorage is available
   - Check token format from backend

2. **401 after login**
   - Check if token is being sent in Authorization header
   - Verify token format matches backend expectations
   - Check backend logs for authentication errors

3. **Redirect loops**
   - Ensure login page doesn't redirect if already authenticated
   - Check ProtectedRoute logic
   - Verify Layout component authentication check

## Testing Checklist

- [ ] Login with valid credentials
- [ ] Login with invalid credentials
- [ ] Login with unverified email
- [ ] Login with locked account
- [ ] Token storage verification
- [ ] Dashboard access after login
- [ ] 401 error handling
- [ ] Logout functionality
- [ ] Auto-redirect from login if authenticated
- [ ] Protected route access without token

## Environment Variables
- `VITE_API_URL`: Backend API URL (default: `http://localhost:8000/api/v1`)
- `import.meta.env.DEV`: Development mode flag





