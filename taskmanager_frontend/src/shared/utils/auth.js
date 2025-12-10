// Get user info from localStorage
export const getUserInfo = () => {
  if (typeof window !== "undefined") {
    const userString = localStorage.getItem("user")
    if (userString) {
      try {
        return JSON.parse(userString)
      } catch (error) {
        console.error("Error parsing user info:", error)
      }
    }
  }
  return { role: "User" } // Default role if not found
}

// Check if user is authenticated
export const isAuthenticated = () => {
  const token = localStorage.getItem("access_token")
  if (!token) {
    return false
  }

  // Check if token has expired
  const expiry = localStorage.getItem("token_expiry")
  if (expiry) {
    try {
      const expiryDate = new Date(expiry)
      const now = new Date()
      
      // Add a small buffer (5 minutes) to account for clock skew and ensure token is still valid
      const bufferTime = 5 * 60 * 1000 // 5 minutes in milliseconds
      
      if (expiryDate.getTime() - bufferTime <= now.getTime()) {
        // Token has expired, clear it
        logout()
        return false
      }
    } catch (error) {
      console.error("Error parsing token expiry:", error)
      // If we can't parse expiry, assume token is invalid
      logout()
      return false
    }
  }

  return true
}

// Logout user
export const logout = () => {
  localStorage.removeItem("access_token")
  localStorage.removeItem("token_expiry")
  localStorage.removeItem("user")
  window.location.href = "/login"
}

// Check if user has a specific role
export const hasRole = (requiredRole) => {
  const user = getUserInfo()
  return user && user.role === requiredRole
}

// Check if user has any of the specified roles
export const hasAnyRole = (roles) => {
  const user = getUserInfo()
  return user && roles.includes(user.role)
}

// Check if user is SuperAdmin
export const isSuperAdmin = () => {
  return hasRole('SuperAdmin')
}

// Check if user is Admin or SuperAdmin
export const isAdminOrHigher = () => {
  return hasAnyRole(['Admin', 'SuperAdmin'])
}

// Check if user is Admin (but not SuperAdmin)
export const isAdmin = () => {
  const user = getUserInfo()
  return user && user.role === 'Admin'
}

// Check if user is regular User
export const isRegularUser = () => {
  const user = getUserInfo()
  return user && user.role === 'User'
}

