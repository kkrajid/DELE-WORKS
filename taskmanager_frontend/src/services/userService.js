import { api } from "./api"

// Function to fetch users with search term
export const searchUsers = async (searchTerm) => {
  try {
    const response = await api.get("/users/", {
      params: { search: searchTerm },
    })

    // Handle both array responses and paginated responses
    const users = Array.isArray(response.data) ? response.data : response.data.results || []

    // Map users to a more usable format
    return users.map((user) => ({
      id: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
      dateJoined: user.date_joined,
      isActive: user.is_active,
    }))
  } catch (error) {
    console.error("Error searching users:", error)
    return []
  }
}

// Function to get user details by ID
export const getUserById = async (userId) => {
  try {
    const response = await api.get(`/users/${userId}/`)
    return response.data
  } catch (error) {
    console.error(`Error fetching user ${userId}:`, error)
    return null
  }
}

// Function to get user names for a list of IDs
export const getUserNames = async (userIds) => {
  if (!userIds || userIds.length === 0) return {}

  try {
    // This would ideally be a batch request, but we'll simulate it
    const userMap = {}

    // For each user ID, fetch the user details
    await Promise.all(
      userIds.map(async (id) => {
        const user = await getUserById(id)
        if (user) {
          userMap[id] = `${user.username} (${user.email})`
        } else {
          userMap[id] = `User ${id.substring(0, 8)}...`
        }
      }),
    )

    return userMap
  } catch (error) {
    console.error("Error fetching user names:", error)
    return {}
  }
}
