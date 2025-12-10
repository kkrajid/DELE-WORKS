"use client"

import { useState, useCallback, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { debounce } from "lodash"
import { toast, ToastContainer } from "react-toastify"
import "react-toastify/dist/ReactToastify.css"
import { projectService, userService } from "../services/api"
import { ProjectItem, ProjectForm, MemberManagement } from "../features/projects/components"
import { ConfirmDialog } from "../shared/components"

const ProjectsPage = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // State for pagination and filters
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({
    search: "",
    is_active: "true",
    start_date__gte: "",
    start_date__lte: "",
    end_date__gte: "",
    end_date__lte: "",
    created_by: "",
  })

  // State for modals
  const [selectedProject, setSelectedProject] = useState(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isMemberModalOpen, setIsMemberModalOpen] = useState(false)
  const [memberAction, setMemberAction] = useState("add")
  
  // State for confirmation dialogs
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: "", message: "", onConfirm: null })

  // Get current user from local storage
  const user = useMemo(() => {
    const storedUser = localStorage.getItem("user")
    return storedUser ? JSON.parse(storedUser) : { role: "User" }
  }, [])

  // Check if user can modify projects
  const canModify = useMemo(() => ["SuperAdmin", "Admin"].includes(user.role), [user.role])

  // Fetch projects with TanStack Query
  const {
    data: projectsData,
    isLoading: isLoadingProjects,
    isError: isProjectsError,
    error: projectsError,
    refetch: refetchProjects,
  } = useQuery({
    queryKey: ["projects", page, filters],
    queryFn: async () => {
      const params = new URLSearchParams()
      params.append("page", page.toString())

      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value.toString())
      })

      const response = await projectService.getProjects(Object.fromEntries(params))
      return response.data
    },
    keepPreviousData: true,
  })

  // Fetch users for member selection (only for admins) - using userService
  const { data: usersData, isLoading: isLoadingUsers } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      const response = await userService.getUsers()
      
      // Handle different response formats
      if (Array.isArray(response.data)) {
        return response.data
      } else if (response.data.results && Array.isArray(response.data.results)) {
        return response.data.results
      } else {
        console.error("Unexpected users response format:", response.data)
        return []
      }
    },
    enabled: canModify,
  })

  // Fetch project stats when a project is selected
  const { data: projectStats, isLoading: isLoadingStats } = useQuery({
    queryKey: ["project-stats", selectedProject?.id],
    queryFn: async () => {
      const response = await projectService.getProjectStats(selectedProject.id)
      return response.data
    },
    enabled: !!selectedProject?.id,
  })

  // Fetch project health metrics (Admin+ only)
  const { data: projectHealth, isLoading: isLoadingHealth } = useQuery({
    queryKey: ["project-health", selectedProject?.id],
    queryFn: async () => {
      const response = await projectService.getProjectHealth(selectedProject.id)
      return response.data
    },
    enabled: !!selectedProject?.id && canModify,
  })

  // Fetch member statistics (Admin+ only)
  const { data: memberStats, isLoading: isLoadingMemberStats } = useQuery({
    queryKey: ["member-statistics", selectedProject?.id],
    queryFn: async () => {
      const response = await projectService.getMemberStatistics(selectedProject.id)
      return response.data
    },
    enabled: !!selectedProject?.id && canModify,
  })

  // Create project mutation
  const createProjectMutation = useMutation({
    mutationFn: async (projectData) => {
      const response = await projectService.createProject(projectData)
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(["projects"])
      setIsCreateModalOpen(false)
      toast.success(`Project "${data.name}" created successfully!`)
    },
    onError: (error) => {
      const errorData = error.response?.data || error.data || {}
      const message = errorData.error || errorData.message || "Failed to create project"
      const code = errorData.code
      
      // Handle specific error codes
      if (code === 'invalid_dates') {
        toast.error('End date must be after start date')
      } else {
        toast.error(message)
      }
    }
  })

  // Update project mutation
  const updateProjectMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const response = await projectService.updateProject(id, data)
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(["projects"])
      setIsEditModalOpen(false)
      toast.success(`Project "${data.name}" updated successfully!`)
    },
    onError: (error) => {
      const errorData = error.response?.data || error.data || {}
      const message = errorData.error || errorData.message || "Failed to update project"
      const code = errorData.code
      
      // Handle specific error codes
      if (code === 'invalid_dates') {
        toast.error('End date must be after start date')
      } else {
        toast.error(message)
      }
    }
  })

  // Delete project mutation
  const deleteProjectMutation = useMutation({
    mutationFn: async (id) => {
      await projectService.deleteProject(id)
      return id
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["projects"])
      toast.success("Project deleted successfully!")
    },
    onError: (error) => {
      const message = error.response?.data?.error || "Failed to delete project"
      toast.error(message)
    }
  })

  // Add member mutation
  const addMemberMutation = useMutation({
    mutationFn: async ({ projectId, userId }) => {
      const response = await projectService.addMember(projectId, userId)
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(["projects"])
      queryClient.invalidateQueries(["project-members"])
      queryClient.invalidateQueries(["member-statistics"])
      setIsMemberModalOpen(false)
      toast.success(data.message || data.status || "Member added successfully!")
    },
    onError: (error) => {
      const errorData = error.response?.data || error.data || {}
      const message = errorData.error || errorData.message || "Failed to add member"
      const code = errorData.code
      
      // Handle specific error codes
      if (code === "user_inactive") {
        toast.error("Cannot add inactive user to project")
      } else if (code === "user_unverified") {
        toast.error("Cannot add unverified user to project")
      } else if (code === "already_member") {
        toast.error("User is already a member of this project")
      } else {
        toast.error(message)
      }
    }
  })

  // Remove member mutation
  const removeMemberMutation = useMutation({
    mutationFn: async ({ projectId, userId }) => {
      const response = await projectService.removeMember(projectId, userId)
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(["projects"])
      queryClient.invalidateQueries(["project-members"])
      queryClient.invalidateQueries(["member-statistics"])
      setIsMemberModalOpen(false)
      toast.success(data.message || data.status || "Member removed successfully!")
    },
    onError: (error) => {
      const errorData = error.response?.data || error.data || {}
      const message = errorData.error || errorData.message || "Failed to remove member"
      const code = errorData.code
      
      // Handle specific error codes
      if (code === "cannot_remove_creator") {
        toast.error("Cannot remove project creator from project")
      } else if (code === "self_removal") {
        toast.error("Cannot remove yourself from project")
      } else if (code === "not_member") {
        toast.error("User is not a member of this project")
      } else {
        toast.error(message)
      }
    }
  })

  // Archive project mutation
  const archiveProjectMutation = useMutation({
    mutationFn: async (projectId) => {
      const response = await projectService.archiveProject(projectId)
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(["projects"])
      toast.success(data.message || "Project archived successfully!")
    },
    onError: (error) => {
      const message = error.response?.data?.error || error.data?.error || "Failed to archive project"
      toast.error(message)
    }
  })

  // Activate project mutation
  const activateProjectMutation = useMutation({
    mutationFn: async (projectId) => {
      const response = await projectService.activateProject(projectId)
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(["projects"])
      toast.success(data.message || "Project activated successfully!")
    },
    onError: (error) => {
      const message = error.response?.data?.error || error.data?.error || "Failed to activate project"
      toast.error(message)
    }
  })

  // Debounced search handler
  const debouncedSearch = useCallback(
    debounce((value) => {
      // This will trigger a refetch with the updated search parameter
      queryClient.invalidateQueries(["projects"])
      setPage(1)
    }, 500),
    [queryClient],
  )

  // Handle filter changes
  const handleFilterChange = useCallback(
    (name, value) => {
      if (name === "search") {
        // Set the input value immediately for UI feedback
        setFilters((prev) => ({ ...prev, search: value }))
        // Use debounced function for API calls
        debouncedSearch(value)
      } else {
        setFilters((prev) => ({ ...prev, [name]: value }))
        setPage(1)
      }
    },
    [debouncedSearch],
  )

  // Handle project selection
  const handleSelectProject = useCallback((project) => {
    setSelectedProject((prev) => (prev?.id === project.id ? null : project))
  }, [])

  // Handle project creation
  const handleCreateProject = useCallback(
    (data) => {
      createProjectMutation.mutate(data)
    },
    [createProjectMutation],
  )

  // Handle project update
  const handleUpdateProject = useCallback(
    (data) => {
      if (selectedProject) {
        updateProjectMutation.mutate({ id: selectedProject.id, data })
      }
    },
    [selectedProject, updateProjectMutation],
  )

  // Handle project deletion
  const handleDeleteProject = useCallback(
    (project) => {
      setConfirmDialog({
        isOpen: true,
        title: "Delete Project",
        message: `Are you sure you want to delete "${project.name}"? This action cannot be undone.`,
        onConfirm: () => {
          deleteProjectMutation.mutate(project.id)
          setConfirmDialog({ isOpen: false, title: "", message: "", onConfirm: null })
        }
      })
    },
    [deleteProjectMutation],
  )

  // Handle project archive
  const handleArchiveProject = useCallback(
    (project) => {
      setConfirmDialog({
        isOpen: true,
        title: "Archive Project",
        message: `Are you sure you want to archive "${project.name}"?`,
        onConfirm: () => {
          archiveProjectMutation.mutate(project.id)
          setConfirmDialog({ isOpen: false, title: "", message: "", onConfirm: null })
        }
      })
    },
    [archiveProjectMutation],
  )

  // Handle project activation
  const handleActivateProject = useCallback(
    (project) => {
      setConfirmDialog({
        isOpen: true,
        title: "Activate Project",
        message: `Are you sure you want to activate "${project.name}"?`,
        onConfirm: () => {
          activateProjectMutation.mutate(project.id)
          setConfirmDialog({ isOpen: false, title: "", message: "", onConfirm: null })
        }
      })
    },
    [activateProjectMutation],
  )

  // Handle member management
  const handleMemberAction = useCallback(
    (userId, username) => {
      if (!selectedProject || !userId) return

      if (memberAction === "add") {
        addMemberMutation.mutate({
          projectId: selectedProject.id,
          userId,
        })
      } else {
        setConfirmDialog({
          isOpen: true,
          title: "Remove Member",
          message: `Are you sure you want to remove "${username}" from "${selectedProject.name}"?`,
          onConfirm: () => {
            removeMemberMutation.mutate({
              projectId: selectedProject.id,
              userId,
            })
            setConfirmDialog({ isOpen: false, title: "", message: "", onConfirm: null })
          }
        })
      }
    },
    [selectedProject, memberAction, addMemberMutation, removeMemberMutation],
  )

  // Open edit modal
  const openEditModal = useCallback((project) => {
    setSelectedProject(project)
    setIsEditModalOpen(true)
  }, [])

  // Open member modal
  const openMemberModal = useCallback((project, action) => {
    setSelectedProject(project)
    setMemberAction(action)
    setIsMemberModalOpen(true)
  }, [])

  // Navigate to project tasks
  const navigateToTasks = useCallback(
    (projectId) => {
      navigate(`/projects/${projectId}/tasks`)
    },
    [navigate],
  )

  // Render loading state
  if (isLoadingProjects && !projectsData) {
    return (
      <div className="container mx-auto p-6 space-y-6">
        <h1 className="text-2xl font-bold">Projects</h1>
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold mb-4">Filters</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="h-10 w-full bg-gray-200 animate-pulse rounded"></div>
            <div className="h-10 w-full bg-gray-200 animate-pulse rounded"></div>
            <div className="h-10 w-full bg-gray-200 animate-pulse rounded"></div>
          </div>
        </div>

        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-lg shadow p-6">
              <div className="h-6 w-3/4 bg-gray-200 animate-pulse rounded mb-2"></div>
              <div className="h-4 w-1/2 bg-gray-200 animate-pulse rounded mb-4"></div>
              <div className="flex gap-2">
                <div className="h-8 w-20 bg-gray-200 animate-pulse rounded"></div>
                <div className="h-8 w-20 bg-gray-200 animate-pulse rounded"></div>
                <div className="h-8 w-20 bg-gray-200 animate-pulse rounded"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  // Render error state
  if (isProjectsError) {
    return (
      <div className="container mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <div className="flex flex-col items-center justify-center p-6">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-12 w-12 text-red-500 mb-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <h2 className="text-xl font-semibold text-red-700 mb-2">Error Loading Projects</h2>
            <p className="text-red-600 mb-4">{projectsError?.message || "Failed to load projects"}</p>
            <button
              onClick={() => refetchProjects()}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Projects</h1>
        {canModify && (
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 flex items-center"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4 mr-2"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Create Project
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4 flex items-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5 mr-2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
            />
          </svg>
          Filters
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Search</label>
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
                type="text"
                placeholder="Search projects..."
                className="w-full pl-10 pr-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                onChange={(e) => handleFilterChange("search", e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">Status</label>
            <select
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              defaultValue={filters.is_active}
              onChange={(e) => handleFilterChange("is_active", e.target.value)}
            >
              <option value="all">All</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          {user.role === "SuperAdmin" && usersData && (
            <div>
              <label className="text-sm font-medium mb-1 block">Created By</label>
              <select
                className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                defaultValue={filters.created_by}
                onChange={(e) => handleFilterChange("created_by", e.target.value)}
              >
                <option value="all">All</option>
                {usersData.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.username}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Start Date From</label>
            <input
              type="date"
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={filters.start_date__gte}
              onChange={(e) => handleFilterChange("start_date__gte", e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Start Date To</label>
            <input
              type="date"
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={filters.start_date__lte}
              onChange={(e) => handleFilterChange("start_date__lte", e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">End Date From</label>
            <input
              type="date"
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={filters.end_date__gte}
              onChange={(e) => handleFilterChange("end_date__gte", e.target.value)}
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">End Date To</label>
            <input
              type="date"
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={filters.end_date__lte}
              onChange={(e) => handleFilterChange("end_date__lte", e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Project List */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold mb-4 flex items-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5 mr-2"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
          Project List
        </h2>
        {projectsData?.results?.length > 0 ? (
          <div className="space-y-4">
            {projectsData.results.map((project) => (
              <ProjectItem
                key={project.id}
                project={project}
                isSelected={selectedProject?.id === project.id}
                stats={projectStats}
                isLoadingStats={isLoadingStats}
                onSelect={handleSelectProject}
                onEdit={openEditModal}
                onDelete={handleDeleteProject}
                onAddMember={() => openMemberModal(project, "add")}
                onRemoveMember={() => openMemberModal(project, "remove")}
                onViewTasks={() => navigateToTasks(project.id)}
                onArchive={handleArchiveProject}
                onActivate={handleActivateProject}
                canModify={canModify}
                health={projectHealth}
                memberStats={memberStats}
                isLoadingHealth={isLoadingHealth}
                isLoadingMemberStats={isLoadingMemberStats}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-8">
            <p className="text-gray-500">No projects found</p>
          </div>
        )}

        {/* Pagination */}
        {projectsData?.count > 0 && (
          <div className="flex justify-between items-center mt-6">
            <button
              onClick={() => setPage(page - 1)}
              disabled={page === 1}
              className={`px-4 py-2 rounded-md ${
                page === 1 ? "bg-gray-200 text-gray-500 cursor-not-allowed" : "bg-blue-500 text-white hover:bg-blue-600"
              }`}
            >
              Previous
            </button>
            <span className="text-sm text-gray-600">
              Page {page} of {Math.ceil(projectsData.count / 20)}
            </span>
            <button
              onClick={() => setPage(page + 1)}
              disabled={page >= Math.ceil(projectsData.count / 20)}
              className={`px-4 py-2 rounded-md ${
                page >= Math.ceil(projectsData.count / 20)
                  ? "bg-gray-200 text-gray-500 cursor-not-allowed"
                  : "bg-blue-500 text-white hover:bg-blue-600"
              }`}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* Create Project Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Create New Project</h2>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-gray-500 hover:text-gray-700">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {(() => {
              return null
            })()}
            <ProjectForm
              users={usersData || []}
              onSubmit={handleCreateProject}
              isLoading={createProjectMutation.isLoading}
            />
          </div>
        </div>
      )}

      {/* Edit Project Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">Edit Project</h2>
              <button onClick={() => setIsEditModalOpen(false)} className="text-gray-500 hover:text-gray-700">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <ProjectForm
              users={usersData || []}
              project={selectedProject}
              onSubmit={handleUpdateProject}
              isLoading={updateProjectMutation.isLoading}
            />
          </div>
        </div>
      )}

      {/* Member Management Modal */}
      {isMemberModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-xl">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">{memberAction === "add" ? "Add Member" : "Remove Member"}</h2>
              <button onClick={() => setIsMemberModalOpen(false)} className="text-gray-500 hover:text-gray-700">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="h-6 w-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <MemberManagement
              action={memberAction}
              project={selectedProject}
              onSubmit={handleMemberAction}
              isLoading={addMemberMutation.isLoading || removeMemberMutation.isLoading}
            />
          </div>
        </div>
      )}
      
      {/* Toast Container */}
      <ToastContainer
        position="top-right"
        autoClose={3000}
        hideProgressBar={false}
        newestOnTop
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />
      
      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm}
        onCancel={() => setConfirmDialog({ isOpen: false, title: "", message: "", onConfirm: null })}
        type="danger"
      />
    </div>
  )
}

export default ProjectsPage
