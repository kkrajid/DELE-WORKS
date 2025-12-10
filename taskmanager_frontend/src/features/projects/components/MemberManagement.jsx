"use client"

import { useState, useCallback, memo } from "react"
import { useQuery } from "@tanstack/react-query"
import { debounce } from "lodash"
import { api, projectService, supportingService } from "../../../services/api"

const MemberManagement = ({ action, project, onSubmit, isLoading }) => {
  const [searchInput, setSearchInput] = useState("")
  const [selectedUserId, setSelectedUserId] = useState("")

  // Debounced search function
  const debouncedSearch = useCallback(
    debounce((value) => {
      setSearchInput(value)
    }, 300),
    [],
  )

  // Handle input change
  const handleSearchChange = useCallback(
    (e) => {
      debouncedSearch(e.target.value)
    },
    [debouncedSearch],
  )

  // Get project members for remove action
  const { data: projectMembers } = useQuery({
    queryKey: ["project-members", project?.id],
    queryFn: async () => {
      if (!project?.id) return []
      try {
        const response = await projectService.getMembers(project.id)
        return Array.isArray(response.data) ? response.data : []
      } catch (error) {
        console.error("Error fetching project members:", error)
        return []
      }
    },
    enabled: action === "remove" && !!project?.id,
  })

  // Search available users for add action
  const { data: searchResults, isLoading: isSearching } = useQuery({
    queryKey: ["available-users", searchInput, project?.id],
    queryFn: async () => {
      if (!project?.id) return []

      try {
        // Use the available_users_for_project endpoint for adding members
        const params = {}
        if (searchInput) {
          params.search = searchInput
        }
        params.exclude_project = project.id

        const response = await supportingService.getAvailableUsersForProject(params)
        // Backend returns: { users: [...], count: ..., total_available: ... }
        // supportingService transforms it to include results array
        const users = response.data?.users || response.data?.results || (Array.isArray(response.data) ? response.data : [])
        return users
      } catch (error) {
        console.error("Error searching available users:", error)
        return []
      }
    },
    enabled: action === "add" && !!project?.id,
  })

  // Determine which users to show based on action
  const displayUsers = action === "add" ? searchResults : projectMembers

  // Handle user selection
  const handleSelectUser = useCallback((userId) => {
    setSelectedUserId(userId)
  }, [])

  // Handle form submission
  const handleSubmit = useCallback(
    (e) => {
      e.preventDefault()
      if (selectedUserId) {
        const selectedUser = displayUsers?.find(u => u.id === selectedUserId)
        const username = selectedUser?.username || 'this user'
        onSubmit(selectedUserId, username)
      }
    },
    [selectedUserId, onSubmit, displayUsers],
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <div className="relative">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-4 w-4 absolute left-3 top-3 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            placeholder={action === "add" ? "Search available users to add..." : "Select member to remove..."}
            className="w-full pl-10 pr-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            onChange={handleSearchChange}
            autoFocus={action === "add"}
            disabled={action === "remove"}
          />
        </div>

        {isSearching ? (
          <div className="text-center py-4">
            <p className="text-sm text-gray-500">Loading...</p>
          </div>
        ) : action === "add" && searchInput && displayUsers?.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-sm text-gray-500">No available users found</p>
          </div>
        ) : action === "remove" && displayUsers?.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-sm text-gray-500">No members to remove</p>
          </div>
        ) : (
          <div className="border rounded-md max-h-60 overflow-y-auto">
            {displayUsers?.map((user) => (
              <div
                key={user.id}
                className={`flex items-center justify-between p-3 cursor-pointer hover:bg-gray-50 ${
                  selectedUserId === user.id ? "bg-blue-50" : ""
                }`}
                onClick={() => handleSelectUser(user.id)}
              >
                <div className="flex items-center gap-2">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5 text-gray-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                    />
                  </svg>
                  <div>
                    <p className="font-medium">{user.username}</p>
                    <p className="text-sm text-gray-500">{user.email}</p>
                    <p className="text-xs text-gray-400">
                      Role: {user.role} | Joined: {new Date(user.date_joined).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                {selectedUserId === user.id && (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5 text-blue-500"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end space-x-2">
        <button
          type="submit"
          disabled={!selectedUserId || isLoading}
          className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:bg-blue-300 disabled:cursor-not-allowed"
        >
          {isLoading ? "Processing..." : action === "add" ? "Add Member" : "Remove Member"}
        </button>
      </div>
    </form>
  )
}

export default memo(MemberManagement)
