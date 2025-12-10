import axios from 'axios';

// Base configuration - use environment variable, localStorage override, or fallback to localhost
const getApiBaseUrl = () => {
  // Check for custom URL in localStorage (for runtime configuration)
  const customUrl = typeof window !== 'undefined' && localStorage.getItem('custom_api_url');
  if (customUrl) {
    return customUrl;
  }
  // Use environment variable or fallback
  return import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
};

const API_BASE_URL = getApiBaseUrl();

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000, // 30 seconds timeout
});

// Request interceptor
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      // Check if token has expired before sending request
      const expiry = localStorage.getItem('token_expiry');
      if (expiry) {
        try {
          const expiryDate = new Date(expiry);
          const now = new Date();
          
          // Validate that expiry date is valid
          if (isNaN(expiryDate.getTime())) {
            console.error('Invalid expiry date format:', expiry);
            // Don't clear token, just log error and continue
            // The backend will reject if token is actually expired
          } else {
            // Add a small buffer (5 minutes) to account for clock skew
            const bufferTime = 5 * 60 * 1000; // 5 minutes in milliseconds
            
            if (expiryDate.getTime() - bufferTime <= now.getTime()) {
              // Token has expired, clear it
              localStorage.removeItem('access_token');
              localStorage.removeItem('token_expiry');
              localStorage.removeItem('user');
              
              // Redirect to login if not already there
              if (window.location.pathname !== '/login') {
                window.location.href = '/login';
              }
              
              // Don't send the request if token is expired
              return Promise.reject(new Error('Token has expired. Please login again.'));
            }
          }
        } catch (error) {
          console.error('Error parsing token expiry:', error, 'Expiry value:', expiry);
          // If we can't parse expiry, don't clear token - let backend handle it
          // This prevents false positives from invalid date formats
        }
      }
      
      // Knox TokenAuthentication supports both "Token" and "Bearer" prefixes
      // Using "Token" as it's the default for Knox
      const trimmedToken = token.trim();
      config.headers.Authorization = `Token ${trimmedToken}`;
      
      // Debug logging in development
      if (import.meta.env.DEV && config.url?.includes('/dashboard')) {
        console.log('[API Request] Dashboard request with token:', {
          url: config.url,
          tokenLength: trimmedToken.length,
          tokenPreview: trimmedToken.substring(0, 20) + '...',
          header: config.headers.Authorization.substring(0, 30) + '...'
        });
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor
api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Handle network errors with better messaging
    if (!error.response && error.code === 'ERR_NETWORK') {
      console.error(`Network Error: Cannot connect to ${API_BASE_URL}. Please ensure the backend server is running.`);
      // Don't throw here, let the component handle it
    }

    // If error is 401, token is invalid or expired
    // Exclude logout and login endpoints from 401 handling to prevent infinite loops
    const isLogoutRequest = originalRequest?.url?.includes('/auth/logout/');
    const isLoginRequest = originalRequest?.url?.includes('/auth/login/');
    
    if (error.response?.status === 401 && !originalRequest._retry && !isLogoutRequest && !isLoginRequest) {
      originalRequest._retry = true;

      // Knox doesn't use refresh tokens - tokens are long-lived (10 hours)
      // If we get 401, the token is invalid or expired, so logout
      // Clear localStorage and redirect to login
      localStorage.removeItem('access_token');
      localStorage.removeItem('token_expiry');
      localStorage.removeItem('user');
      
      // Only redirect if we're not already on the login page
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
      
      return Promise.reject(error);
    }

    return Promise.reject(error);
  }
);

/**
 * Error handling utility
 * @param {Error} error - Axios error object
 * @returns {Object} - Standardized error object
 */
const handleApiError = (error) => {
  const errorResponse = {
    message: 'An unexpected error occurred',
    code: 'unknown_error',
    status: 500,
    originalError: error
  };

  if (error.response) {
    // Server responded with a status code outside of 2xx range
    errorResponse.status = error.response.status;
    errorResponse.message = error.response.data?.error || error.response.statusText;
    errorResponse.code = error.response.data?.code || `http_${error.response.status}`;
    errorResponse.data = error.response.data;
  } else if (error.request) {
    // Request was made but no response received
    if (error.code === 'ERR_NETWORK' || error.message === 'Network Error') {
      errorResponse.message = `Cannot connect to server. Please check if the backend is running at ${API_BASE_URL}`;
      errorResponse.code = 'network_error';
      errorResponse.status = 0;
    } else if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
      errorResponse.message = 'Request timeout. The server is taking too long to respond.';
      errorResponse.code = 'timeout_error';
      errorResponse.status = 0;
    } else {
      errorResponse.message = 'No response received from server';
      errorResponse.code = 'network_error';
      errorResponse.status = 0;
    }
  } else {
    // Error setting up the request
    errorResponse.message = error.message || 'Error setting up the request';
    errorResponse.code = 'request_setup_error';
  }

  return errorResponse;
};

// Cache configuration
const cache = {
  data: new Map(),
  ttl: 60000, // 1 minute default TTL
  get: (key) => {
    const item = cache.data.get(key);
    if (!item) return null;

    if (Date.now() > item.expiry) {
      cache.data.delete(key);
      return null;
    }

    return item.value;
  },
  set: (key, value, ttl = cache.ttl) => {
    const expiry = Date.now() + ttl;
    cache.data.set(key, { value, expiry });
  },
  invalidate: (keyPattern) => {
    if (keyPattern instanceof RegExp) {
      for (const key of cache.data.keys()) {
        if (keyPattern.test(key)) {
          cache.data.delete(key);
        }
      }
    } else {
      cache.data.delete(keyPattern);
    }
  },
  clear: () => {
    cache.data.clear();
  }
};

// Authentication Services
// Accessible by: All users (unauthenticated)
const authService = {
  /**
   * Login user
   * @param {Object} credentials - User credentials
   * @param {string} credentials.username - Username
   * @param {string} credentials.password - Password
   * @returns {Promise} - Response with tokens and user data
   * 
   * Request:
   * - Method: POST
   * - Body: { username, password }
   * 
   * Response:
   * - Success: { refresh, access, user: { id, username, email, role } }
   * - Error: { error: string, code: string }
   */
  login: async (credentials) => {
    // Create a fresh axios instance without interceptors for login
    // This ensures no old tokens are sent with the login request
    const loginApi = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000,
    });

    const response = await loginApi.post("/auth/login/", credentials)

    // Store token and user info (Knox uses single token, not access/refresh)
    // Trim token to remove any whitespace
    const token = response.data.token?.trim() || response.data.token;
    if (!token) {
      throw new Error('No token received from server');
    }
    
    localStorage.setItem("access_token", token)
    localStorage.setItem("token_expiry", response.data.expiry)
    localStorage.setItem("user", JSON.stringify(response.data.user))

    // Verify token was stored
    const verifyToken = localStorage.getItem("access_token");
    if (!verifyToken || verifyToken !== token) {
      console.error('[Login] Token storage verification failed', {
        expected: token.substring(0, 20),
        stored: verifyToken?.substring(0, 20)
      });
      throw new Error('Token storage failed');
    }

    return response.data
  },


  /**
   * Note: Knox doesn't use refresh tokens - tokens are long-lived (10 hours)
   * and auto-refresh. If token expires, user needs to login again.
   */
  refreshToken: () => {
    // Knox tokens don't need refresh - they auto-refresh
    // This method is kept for compatibility but does nothing
    return Promise.reject(new Error('Token refresh not needed with Knox authentication'));
  },

  /**
   * Logout user
   * @param {string} refreshToken - Refresh token to invalidate
   * @returns {Promise} - Response with logout status
   * 
   * Request:
   * - Method: POST
   * - Body: { refresh_token }
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: { message: string }
   * - Error: { error: string, code: string }
   */
  logout: async () => {
    // Clear local storage first to prevent interceptor loops
    const token = localStorage.getItem("access_token");
    localStorage.removeItem("access_token")
    localStorage.removeItem("token_expiry")
    localStorage.removeItem("user")
    
    // Try to invalidate token on server if we had one
    if (token) {
      try {
        // Create a temporary axios instance without interceptors for logout
        const logoutApi = axios.create({
          baseURL: API_BASE_URL,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Token ${token.trim()}`
          }
        });
        await logoutApi.post("/auth/logout/")
      } catch {
        // Ignore errors - token might already be invalid or server might be down
        // This is expected behavior
      }
    }
  },


  /**
   * Logout from all devices
   * @returns {Promise} - Response with logout status
   * 
   * Request:
   * - Method: POST
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: { message: string }
   * - Error: { error: string, code: string }
   */
  logoutAll: () => {
    return api.post('/auth/logout-all/')
      .then(response => {
        localStorage.removeItem('access_token');
        localStorage.removeItem('token_expiry');
        localStorage.removeItem('user');
        cache.clear(); // Clear cache on logout
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Register new user
   * @param {Object} userData - User registration data
   * @param {string} userData.username - Username
   * @param {string} userData.email - Email
   * @param {string} userData.password - Password
   * @param {string} userData.password2 - Password confirmation
   * @returns {Promise} - Response with registration status
   * 
   * Request:
   * - Method: POST
   * - Body: { username, email, password, password2 }
   * 
   * Response:
   * - Success: { message: string }
   * - Error: { error: string, code: string }
   */
  register: async (userData) => {
    const response = await api.post("/auth/register/", userData)
    return response.data
  },

  /**
   * Resend verification email
   * @param {string} email - User email
   * @returns {Promise} - Response with resend status
   * 
   * Request:
   * - Method: POST
   * - Body: { email }
   * 
   * Response:
   * - Success: { message: string }
   * - Error: { error: string, code: string }
   */
  resendVerification: (email) => {
    return api.post('/auth/resend-verification/', { email })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Request password reset
   * @param {string} email - User email
   * @returns {Promise} - Response with reset request status
   * 
   * Request:
   * - Method: POST
   * - Body: { email }
   * 
   * Response:
   * - Success: { message: string }
   * - Error: { error: string, code: string }
   */
  requestPasswordReset: (email) => {
    return api.post('/auth/password-reset/', { email })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Validate password reset token
   * @param {string} uidb64 - User ID encoded
   * @param {string} token - Reset token
   * @returns {Promise} - Response with token validation status
   * 
   * Request:
   * - Method: GET
   * - URL: /auth/password-reset-confirm/{uidb64}/{token}/
   * 
   * Response:
   * - Success: { message: string, uidb64: string, token: string }
   * - Error: { error: string, code: string }
   */
  validateResetToken: (uidb64, token) => {
    return api.get(`/auth/password-reset-confirm/${uidb64}/${token}/`)
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Reset password
   * @param {Object} resetData - Password reset data
   * @param {string} resetData.uidb64 - User ID encoded
   * @param {string} resetData.token - Reset token
   * @param {string} resetData.password - New password
   * @param {string} resetData.password2 - New password confirmation
   * @returns {Promise} - Response with reset status
   * 
   * Request:
   * - Method: POST
   * - Body: { uidb64, token, password, password2 }
   * 
   * Response:
   * - Success: { message: string }
   * - Error: { error: string, code: string }
   */
  resetPassword: (resetData) => {
    return api.post('/auth/password-reset-confirm/', resetData)
      .catch(error => {
        throw handleApiError(error);
      });
  }
};

// User Services
// Accessible by: SuperAdmin, Admin (limited)
const userService = {
  /**
   * Get all users
   * @param {Object} params - Query parameters
   * @returns {Promise} - Response with users list
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * - Query Params: search, role, is_active, page, page_size
   * 
   * Response:
   * - Success: { count, next, previous, results: [User] }
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin (all users), Admin (Can also list all users)
   */
  getUsers: (params = {}) => {
    const cacheKey = `users_${JSON.stringify(params)}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get('/users/', { params })
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Get user by ID
   * @param {string} id - User ID
   * @returns {Promise} - Response with user data
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: User object
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin (any user), Admin (only self)
   */
  getUser: (id) => {
    const cacheKey = `user_${id}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get(`/users/${id}/`)
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Create new user
   * @param {Object} userData - User data
   * @returns {Promise} - Response with created user
   * 
   * Request:
   * - Method: POST
   * - Headers: { Authorization: Bearer token }
   * - Body: User data
   * 
   * Response:
   * - Success: User object
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin only
   */
  createUser: (userData) => {
    return api.post('/users/', userData)
      .then(response => {
        cache.invalidate(/^users_/); // Invalidate users list cache
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Update user
   * @param {string} id - User ID
   * @param {Object} userData - User data to update
   * @returns {Promise} - Response with updated user
   * 
   * Request:
   * - Method: PUT
   * - Headers: { Authorization: Bearer token }
   * - Body: User data
   * 
   * Response:
   * - Success: User object
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin only
   */
  updateUser: (id, userData) => {
    return api.put(`/users/${id}/`, userData)
      .then(response => {
        cache.invalidate(`user_${id}`);
        cache.invalidate(/^users_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Partially update user
   * @param {string} id - User ID
   * @param {Object} userData - User data to update
   * @returns {Promise} - Response with updated user
   * 
   * Request:
   * - Method: PATCH
   * - Headers: { Authorization: Bearer token }
   * - Body: Partial user data
   * 
   * Response:
   * - Success: User object
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin only
   */
  patchUser: (id, userData) => {
    return api.patch(`/users/${id}/`, userData)
      .then(response => {
        cache.invalidate(`user_${id}`);
        cache.invalidate(/^users_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Delete user
   * @param {string} id - User ID
   * @returns {Promise} - Response with deletion status
   * 
   * Request:
   * - Method: DELETE
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: 204 No Content
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin only
   */
  deleteUser: (id) => {
    return api.delete(`/users/${id}/`)
      .then(response => {
        cache.invalidate(`user_${id}`);
        cache.invalidate(/^users_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Deactivate user
   * @param {string} id - User ID
   * @returns {Promise} - Response with deactivation status
   * 
   * Request:
   * - Method: POST
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: { message: string }
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin only
   */
  deactivateUser: (id) => {
    return api.post(`/users/${id}/deactivate/`)
      .then(response => {
        cache.invalidate(`user_${id}`);
        cache.invalidate(/^users_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Activate user
   * @param {string} id - User ID
   * @returns {Promise} - Response with activation status
   * 
   * Request:
   * - Method: POST
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: { message: string }
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin only
   */
  activateUser: (id) => {
    return api.post(`/users/${id}/activate/`)
      .then(response => {
        cache.invalidate(`user_${id}`);
        cache.invalidate(/^users_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Change user role
   * @param {string} id - User ID
   * @param {string} role - New role
   * @returns {Promise} - Response with role change status
   * 
   * Request:
   * - Method: POST
   * - Headers: { Authorization: Bearer token }
   * - Body: { role }
   * 
   * Response:
   * - Success: { status: string, new_role: string }
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin only
   */
  changeUserRole: (id, role) => {
    return api.post(`/users/${id}/change_role/`, { role })
      .then(response => {
        cache.invalidate(`user_${id}`);
        cache.invalidate(/^users_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Get user management statistics
   * @param {Object} params - Query parameters (search, role, is_active)
   * @returns {Promise} - Response with user statistics
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * - Query Params: search, role, is_active
   * 
   * Response:
   * - Success: { total, active, inactive, admins, users }
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin only
   * Endpoint: GET /api/v1/user-management-stats/
   */
  getUserStats: (params = {}) => {
    const cacheKey = `user_stats_${JSON.stringify(params)}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get('/user-management-stats/', { params })
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  }
};

// Project Services
// Accessible by: SuperAdmin (all), Admin (own/member), User (member only)
const projectService = {
  /**
   * Get all projects
   * @param {Object} params - Query parameters
   * @returns {Promise} - Response with projects list
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * - Query Params: search, is_active, created_by, start_date, end_date, page, page_size
   * 
   * Response:
   * - Success: { count, next, previous, results: [Project] }
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: all projects
   * - Admin: projects created by them or where they are members
   * - User: projects where they are members
   */
  getProjects: (params = {}) => {
    const cacheKey = `projects_${JSON.stringify(params)}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get('/projects/', { params })
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Get project by ID
   * @param {string} id - Project ID
   * @returns {Promise} - Response with project data
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: Project object
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: any project
   * - Admin: projects created by them or where they are members
   * - User: projects where they are members
   */
  getProject: (id) => {
    const cacheKey = `project_${id}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get(`/projects/${id}/`)
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Create new project
   * @param {Object} projectData - Project data
   * @returns {Promise} - Response with created project
   * 
   * Request:
   * - Method: POST
   * - Headers: { Authorization: Bearer token }
   * - Body: Project data (name, description, start_date, end_date, members)
   * 
   * Response:
   * - Success: Project object
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin, Admin
   */
  createProject: (projectData) => {
    return api.post('/projects/', projectData)
      .then(response => {
        cache.invalidate(/^projects_/); // Invalidate projects list cache
        cache.invalidate(/^dashboard_/); // Invalidate dashboard cache
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Update project
   * @param {string} id - Project ID
   * @param {Object} projectData - Project data to update
   * @returns {Promise} - Response with updated project
   * 
   * Request:
   * - Method: PUT
   * - Headers: { Authorization: Bearer token }
   * - Body: Project data
   * 
   * Response:
   * - Success: Project object
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin, Admin (if created by them)
   */
  updateProject: (id, projectData) => {
    return api.put(`/projects/${id}/`, projectData)
      .then(response => {
        cache.invalidate(`project_${id}`);
        cache.invalidate(/^projects_/);
        cache.invalidate(/^dashboard_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Partially update project
   * @param {string} id - Project ID
   * @param {Object} projectData - Project data to update
   * @returns {Promise} - Response with updated project
   * 
   * Request:
   * - Method: PATCH
   * - Headers: { Authorization: Bearer token }
   * - Body: Partial project data
   * 
   * Response:
   * - Success: Project object
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin, Admin (if created by them)
   */
  patchProject: (id, projectData) => {
    return api.patch(`/projects/${id}/`, projectData)
      .then(response => {
        cache.invalidate(`project_${id}`);
        cache.invalidate(/^projects_/);
        cache.invalidate(/^dashboard_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Delete project
   * @param {string} id - Project ID
   * @returns {Promise} - Response with deletion status
   * 
   * Request:
   * - Method: DELETE
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: 204 No Content
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin, Admin (if created by them)
   */
  deleteProject: (id) => {
    return api.delete(`/projects/${id}/`)
      .then(response => {
        cache.invalidate(`project_${id}`);
        cache.invalidate(/^projects_/);
        cache.invalidate(/^dashboard_/);
        cache.invalidate(new RegExp(`^project_${id}_tasks_`));
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Add member to project
   * @param {string} projectId - Project ID
   * @param {string} userId - User ID to add
   * @returns {Promise} - Response with member addition status
   * 
   * Request:
   * - Method: POST
   * - Headers: { Authorization: Bearer token }
   * - Body: { user_id }
   * 
   * Response:
   * - Success: { status: string }
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin, Admin (if created by them)
   */
  addMember: (projectId, userId) => {
    return api.post(`/projects/${projectId}/add_member/`, { user_id: userId })
      .then(response => {
        cache.invalidate(`project_${projectId}`);
        cache.invalidate(/^projects_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Remove member from project
   * @param {string} projectId - Project ID
   * @param {string} userId - User ID to remove
   * @returns {Promise} - Response with member removal status
   * 
   * Request:
   * - Method: POST
   * - Headers: { Authorization: Bearer token }
   * - Body: { user_id }
   * 
   * Response:
   * - Success: { status: string }
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin, Admin (if created by them)
   */
  removeMember: (projectId, userId) => {
    return api.post(`/projects/${projectId}/remove_member/`, { user_id: userId })
      .then(response => {
        cache.invalidate(`project_${projectId}`);
        cache.invalidate(/^projects_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Get project statistics
   * @param {string} projectId - Project ID
   * @returns {Promise} - Response with project stats
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: { task_status, overdue_tasks, total_hours, member_count }
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: any project
   * - Admin: projects created by them or where they are members
   * - User: projects where they are members
   */
  getProjectStats: (projectId) => {
    const cacheKey = `project_${projectId}_stats`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get(`/projects/${projectId}/stats/`)
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Get tasks for a project
   * @param {string} projectId - Project ID
   * @param {Object} params - Query parameters
   * @returns {Promise} - Response with project tasks
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * - Query Params: status, priority, due_date, assigned_to, created_by, page, page_size
   * 
   * Response:
   * - Success: { count, next, previous, results: [Task] }
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: any project
   * - Admin: projects created by them or where they are members
   * - User: projects where they are members
   */
  getProjectTasks: (projectId, params = {}) => {
    const cacheKey = `project_${projectId}_tasks_${JSON.stringify(params)}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get(`/projects/${projectId}/tasks/`, { params })
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  }
};

// Task Services
// Accessible by: SuperAdmin (all), Admin (own projects), User (assigned tasks)
const taskService = {
  /**
   * Get all tasks
   * @param {Object} params - Query parameters
   * @returns {Promise} - Response with tasks list
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * - Query Params: search, status, priority, due_date, project, assigned_to, created_by, page, page_size
   * 
   * Response:
   * - Success: { count, next, previous, results: [Task] }
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: all tasks
   * - Admin: tasks in projects created by them or where they are members
   * - User: tasks assigned to them
   */
  getTasks: (params = {}) => {
    const cacheKey = `tasks_${JSON.stringify(params)}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get('/tasks/', { params })
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Get task by ID
   * @param {string} id - Task ID
   * @returns {Promise} - Response with task data
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: Task object
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: any task
   * - Admin: tasks in projects created by them or where they are members
   * - User: tasks assigned to them
   */
  getTask: (id) => {
    const cacheKey = `task_${id}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get(`/tasks/${id}/`)
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Create new task
   * @param {Object} taskData - Task data
   * @returns {Promise} - Response with created task
   * 
   * Request:
   * - Method: POST
   * - Headers: { Authorization: Bearer token }
   * - Body: Task data (title, description, project, assigned_to, status, priority, due_date)
   * 
   * Response:
   * - Success: Task object
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin, Admin
   */
  createTask: (taskData) => {
    return api.post('/tasks/', taskData)
      .then(response => {
        cache.invalidate(/^tasks_/); // Invalidate tasks list cache
        cache.invalidate(/^dashboard_/); // Invalidate dashboard cache
        if (taskData.project) {
          cache.invalidate(new RegExp(`^project_${taskData.project}_tasks_`));
          cache.invalidate(`project_${taskData.project}_stats`);
        }
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Update task
   * @param {string} id - Task ID
   * @param {Object} taskData - Task data to update
   * @returns {Promise} - Response with updated task
   * 
   * Request:
   * - Method: PUT
   * - Headers: { Authorization: Bearer token }
   * - Body: Task data
   * 
   * Response:
   * - Success: Task object
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin, Admin
   */
  updateTask: (id, taskData) => {
    return api.put(`/tasks/${id}/`, taskData)
      .then(response => {
        cache.invalidate(`task_${id}`);
        cache.invalidate(/^tasks_/);
        cache.invalidate(/^dashboard_/);
        if (taskData.project) {
          cache.invalidate(new RegExp(`^project_${taskData.project}_tasks_`));
          cache.invalidate(`project_${taskData.project}_stats`);
        }
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Partially update task
   * @param {string} id - Task ID
   * @param {Object} taskData - Task data to update
   * @returns {Promise} - Response with updated task
   * 
   * Request:
   * - Method: PATCH
   * - Headers: { Authorization: Bearer token }
   * - Body: Partial task data
   * 
   * Response:
   * - Success: Task object
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin, Admin
   */
  patchTask: (id, taskData) => {
    return api.patch(`/tasks/${id}/`, taskData)
      .then(response => {
        cache.invalidate(`task_${id}`);
        cache.invalidate(/^tasks_/);
        cache.invalidate(/^dashboard_/);
        // We need to get the project ID from the response
        if (response.data && response.data.project) {
          cache.invalidate(new RegExp(`^project_${response.data.project}_tasks_`));
          cache.invalidate(`project_${response.data.project}_stats`);
        }
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Delete task
   * @param {string} id - Task ID
   * @returns {Promise} - Response with deletion status
   * 
   * Request:
   * - Method: DELETE
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: 204 No Content
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin, Admin
   */
  deleteTask: (id) => {
    // First get the task to know its project
    return api.get(`/tasks/${id}/`)
      .then(taskResponse => {
        const projectId = taskResponse.data.project;

        return api.delete(`/tasks/${id}/`)
          .then(response => {
            cache.invalidate(`task_${id}`);
            cache.invalidate(/^tasks_/);
            cache.invalidate(/^dashboard_/);
            if (projectId) {
              cache.invalidate(new RegExp(`^project_${projectId}_tasks_`));
              cache.invalidate(`project_${projectId}_stats`);
            }
            return response;
          });
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Change task status
   * @param {string} id - Task ID
   * @param {string} status - New status
   * @returns {Promise} - Response with updated task
   * 
   * Request:
   * - Method: POST
   * - Headers: { Authorization: Bearer token }
   * - Body: { status }
   * 
   * Response:
   * - Success: Task object
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: any task
   * - Admin: tasks in projects created by them or where they are members
   * - User: tasks assigned to them
   */
  changeTaskStatus: (id, status) => {
    return api.post(`/tasks/${id}/change_status/`, { status })
      .then(response => {
        cache.invalidate(`task_${id}`);
        cache.invalidate(/^tasks_/);
        cache.invalidate(/^dashboard_/);
        // We need to get the project ID from the response
        if (response.data && response.data.project) {
          cache.invalidate(new RegExp(`^project_${response.data.project}_tasks_`));
          cache.invalidate(`project_${response.data.project}_stats`);
        }
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Get task reports
   * @param {string} id - Task ID
   * @returns {Promise} - Response with task reports
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: Array of TaskReport objects
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: any task
   * - Admin: tasks in projects created by them or where they are members
   * - User: tasks assigned to them
   */
  getTaskReports: (id) => {
    const cacheKey = `task_${id}_reports`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get(`/tasks/${id}/reports/`)
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  }
};

// Task Report Services
// Accessible by: SuperAdmin (all), Admin (own projects), User (own reports)
const taskReportService = {
  /**
   * Get all task reports
   * @param {Object} params - Query parameters
   * @returns {Promise} - Response with task reports list
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * - Query Params: task, report_date, user, page, page_size
   * 
   * Response:
   * - Success: { count, next, previous, results: [TaskReport] }
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: all reports
   * - Admin: reports for tasks in their projects
   * - User: their own reports
   */
  getTaskReports: (params = {}) => {
    const cacheKey = `task_reports_${JSON.stringify(params)}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get('/task-reports/', { params })
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Get task report by ID
   * @param {string} id - Task report ID
   * @returns {Promise} - Response with task report data
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: TaskReport object
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: any report
   * - Admin: reports for tasks in their projects
   * - User: their own reports
   */
  getTaskReport: (id) => {
    const cacheKey = `task_report_${id}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get(`/task-reports/${id}/`)
      .then(response => {
        cache.set(cacheKey, response, 30000); // Cache for 30 seconds
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Create new task report
   * @param {Object} reportData - Task report data
   * @returns {Promise} - Response with created task report
   * 
   * Request:
   * - Method: POST
   * - Headers: { Authorization: Bearer token }
   * - Body: Report data (task, report_text, worked_hours, report_date)
   * 
   * Response:
   * - Success: TaskReport object
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: for any task
   * - Admin: for tasks in their projects
   * - User: for tasks assigned to them
   */
  createTaskReport: (reportData) => {
    return api.post('/task-reports/', reportData)
      .then(response => {
        cache.invalidate(/^task_reports_/); // Invalidate reports list cache
        if (reportData.task) {
          cache.invalidate(`task_${reportData.task}_reports`);
        }
        cache.invalidate(/^dashboard_/); // Invalidate dashboard cache
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Update task report
   * @param {string} id - Task report ID
   * @param {Object} reportData - Task report data to update
   * @returns {Promise} - Response with updated task report
   * 
   * Request:
   * - Method: PUT
   * - Headers: { Authorization: Bearer token }
   * - Body: Report data
   * 
   * Response:
   * - Success: TaskReport object
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: any report
   * - Admin: reports for tasks in their projects
   * - User: their own reports
   */
  updateTaskReport: (id, reportData) => {
    return api.put(`/task-reports/${id}/`, reportData)
      .then(response => {
        cache.invalidate(`task_report_${id}`);
        cache.invalidate(/^task_reports_/);
        if (reportData.task) {
          cache.invalidate(`task_${reportData.task}_reports`);
        }
        cache.invalidate(/^dashboard_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Partially update task report
   * @param {string} id - Task report ID
   * @param {Object} reportData - Task report data to update
   * @returns {Promise} - Response with updated task report
   * 
   * Request:
   * - Method: PATCH
   * - Headers: { Authorization: Bearer token }
   * - Body: Partial report data
   * 
   * Response:
   * - Success: TaskReport object
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: any report
   * - Admin: reports for tasks in their projects
   * - User: their own reports
   */
  patchTaskReport: (id, reportData) => {
    return api.patch(`/task-reports/${id}/`, reportData)
      .then(response => {
        cache.invalidate(`task_report_${id}`);
        cache.invalidate(/^task_reports_/);
        // We need to get the task ID from the response
        if (response.data && response.data.task) {
          cache.invalidate(`task_${response.data.task}_reports`);
        }
        cache.invalidate(/^dashboard_/);
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Delete task report
   * @param {string} id - Task report ID
   * @returns {Promise} - Response with deletion status
   * 
   * Request:
   * - Method: DELETE
   * - Headers: { Authorization: Bearer token }
   * 
   * Response:
   * - Success: 204 No Content
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: any report
   * - Admin: reports for tasks in their projects
   * - User: their own reports
   */
  deleteTaskReport: (id) => {
    // First get the report to know its task
    return api.get(`/task-reports/${id}/`)
      .then(reportResponse => {
        const taskId = reportResponse.data.task;

        return api.delete(`/task-reports/${id}/`)
          .then(response => {
            cache.invalidate(`task_report_${id}`);
            cache.invalidate(/^task_reports_/);
            if (taskId) {
              cache.invalidate(`task_${taskId}_reports`);
            }
            cache.invalidate(/^dashboard_/);
            return response;
          });
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },

  /**
   * Get task report summary
   * @param {Object} params - Query parameters (from, to)
   * @returns {Promise} - Response with report summary
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * - Query Params: from (date), to (date)
   * 
   * Response:
   * - Success: { daily_summary, project_summary, total_hours, from_date, to_date }
   * - Error: { error: string, code: string }
   * 
   * Roles: 
   * - SuperAdmin: all reports
   * - Admin: reports for tasks in their projects
   * - User: their own reports
   */
  getReportSummary: (params = {}) => {
    const cacheKey = `report_summary_${JSON.stringify(params)}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get('/task-reports/summary/', { params })
      .then(response => {
        cache.set(cacheKey, response, 60000); // Cache for 1 minute
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  }
};

// Dashboard Service
// Accessible by: All authenticated users (content varies by role)
const dashboardService = {
  /**
   * Get dashboard data
   * @param {Object} params - Query parameters (start_date, end_date)
   * @returns {Promise} - Response with dashboard data
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * - Query Params: start_date, end_date
   * 
   * Response:
   * - Success: Dashboard data (varies by role)
   * - Error: { error: string, code: string }
   * 
   * Roles: All authenticated users (content varies by role)
   */
  getDashboard: (params = {}) => {
    const cacheKey = `dashboard_${JSON.stringify(params)}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get('/dashboard/', { params })
      .then(response => {
        cache.set(cacheKey, response.data, 30000); // Cache for 30 seconds
        return response.data;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },
};

// Login Attempts Service
// Accessible by: SuperAdmin only
const loginAttemptService = {
  /**
   * Get login attempts
   * @param {Object} params - Query parameters
   * @returns {Promise} - Response with login attempts list
   * 
   * Request:
   * - Method: GET
   * - Headers: { Authorization: Bearer token }
   * - Query Params: user, ip_address, successful, page, page_size
   * 
   * Response:
   * - Success: { count, next, previous, results: [LoginAttempt] }
   * - Error: { error: string, code: string }
   * 
   * Roles: SuperAdmin only
   */
  getLoginAttempts: (params = {}) => {
    const cacheKey = `login_attempts_${JSON.stringify(params)}`;
    const cachedData = cache.get(cacheKey);

    if (cachedData) {
      return Promise.resolve(cachedData);
    }

    return api.get('/login-attempts/', { params })
      .then(response => {
        cache.set(cacheKey, response, 60000); // Cache for 1 minute
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  }
};

// Epic Service
const epicService = {
  getAll: (params) => api.get('/epics/', { params }),
  getById: (id) => api.get(`/epics/${id}/`),
  create: (data) => api.post('/epics/', data),
  update: (id, data) => api.put(`/epics/${id}/`, data),
  delete: (id) => api.delete(`/epics/${id}/`),
  getTasks: (id) => api.get(`/epics/${id}/tasks/`),
};

// Sprint Service
const sprintService = {
  getAll: (params) => api.get('/sprints/', { params }),
  getById: (id) => api.get(`/sprints/${id}/`),
  create: (data) => api.post('/sprints/', data),
  update: (id, data) => api.put(`/sprints/${id}/`, data),
  delete: (id) => api.delete(`/sprints/${id}/`),
  start: (id) => api.post(`/sprints/${id}/start_sprint/`),
  complete: (id) => api.post(`/sprints/${id}/complete_sprint/`),
  addTask: (id, taskId) => api.post(`/sprints/${id}/add_task/`, { task_id: taskId }),
  getTasks: (id) => api.get(`/sprints/${id}/tasks/`),
  getBurndown: (id) => api.get(`/sprints/${id}/burndown/`),
};

// Supporting Service - Additional utility endpoints
const supportingService = {
  /**
   * Get available users for project member selection
   * @param {Object} params - Query parameters
   * @param {string} params.search - Search term for username/email (optional)
   * @param {string} params.exclude_project - Project UUID to exclude already added members (optional)
   * @param {string} params.role - Filter by role (optional)
   * @returns {Promise} - Response with available users list
   * 
   * Endpoint: GET /users/available-for-project/
   * Response: { users: [...], count: number, total_available: number }
   */
  getAvailableUsersForProject: (params = {}) => {
    return api.get('/users/available-for-project/', { params })
      .then(response => {
        // Transform response to match expected format
        // Backend returns: { users: [...], count: ..., total_available: ... }
        // Frontend expects: response.data.results or response.data to be an array
        if (response.data && response.data.users) {
          // Return in a format that matches what MemberManagement expects
          return {
            ...response,
            data: {
              ...response.data,
              results: response.data.users, // Add results array for compatibility
            }
          };
        }
        return response;
      })
      .catch(error => {
        throw handleApiError(error);
      });
  },
};

// Export all services and utilities
export {
  api,
  authService,
  userService,
  projectService,
  taskService,
  taskReportService,
  dashboardService,
  loginAttemptService,
  epicService,
  sprintService,
  supportingService,
  handleApiError,
  cache
};

// Default export for convenience
export default {
  api,
  auth: authService,
  users: userService,
  projects: projectService,
  tasks: taskService,
  reports: taskReportService,
  dashboard: dashboardService,
  loginAttempts: loginAttemptService,
  handleApiError,
  cache
};