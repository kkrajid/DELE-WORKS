import { useState, useCallback, useMemo, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { DragDropContext, Droppable } from "@hello-pangea/dnd"
import { toast } from "react-toastify"
import { KanbanColumn, TaskFilters, TaskForm, TaskDetails } from "../features/tasks/components"
import { ConfirmDialog } from "../shared/components"
import { api } from "../services/api"
import { getUserInfo } from "../shared/utils/auth"

const KanbanTaskPage = () => {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // Get current user info with role
  const user = useMemo(() => getUserInfo(), [])

  // Check permissions based on role
  const permissions = useMemo(
    () => ({
      canCreate: ["SuperAdmin", "Admin"].includes(user?.role),
      canEdit: ["SuperAdmin", "Admin"].includes(user?.role),
      canDelete: ["SuperAdmin"].includes(user?.role),
      canAssign: ["SuperAdmin", "Admin"].includes(user?.role),
      canChangeStatus: true, // All roles can change status
      canViewAll: ["SuperAdmin", "Admin"].includes(user?.role),
    }),
    [user?.role],
  )

  // State for filters, modals, and kanban data
  const [filters, setFilters] = useState({
    search: "",
    priority: "",
    assigned_to: "",
    due_date__gte: "",
    due_date__lte: "",
    created_by: "",
  })
  const [selectedTask, setSelectedTask] = useState(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false)
  const [kanbanData, setKanbanData] = useState({
    "To Do": [],
    "In Progress": [],
    Completed: [],
    Blocked: [],
  })
  const [apiError, setApiError] = useState(null)
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: "", message: "", onConfirm: null })

  // Fetch tasks with filters
  const {
    data: tasksData,
    isLoading: isLoadingTasks,
    isError: isTasksError,
    error: tasksError,
    refetch: refetchTasks,
  } = useQuery({
    queryKey: ["tasks", projectId, filters],
    queryFn: async () => {
      try {
        const params = new URLSearchParams()

        if (projectId) {
          params.append("project", projectId)
        }

        // Add filters to params
        Object.entries(filters).forEach(([key, value]) => {
          if (value) params.append(key, value.toString())
        })

        // If user is not admin or superadmin, only show their tasks
        if (!permissions.canViewAll) {
          params.append("assigned_to", user.id)
        }

        const response = await api.get(`/tasks/?${params.toString()}`)
        return response.data
      } catch (error) {
        console.error("Error fetching tasks:", error)
        throw error
      }
    },
  })

  // Fetch project details if projectId is provided
  const { data: projectData } = useQuery({
    queryKey: ["project-details", projectId],
    queryFn: async () => {
      if (!projectId) return null
      try {
        const response = await api.get(`/projects/${projectId}/`)
        return response.data
      } catch (error) {
        console.error("Error fetching project details:", error)
        throw error
      }
    },
    enabled: !!projectId,
  })

  // Organize tasks into kanban columns
  useEffect(() => {
    if (tasksData?.results) {
      const newKanbanData = {
        "To Do": [],
        "In Progress": [],
        Completed: [],
        Blocked: [],
      }

      tasksData.results.forEach((task) => {
        if (newKanbanData[task.status]) {
          newKanbanData[task.status].push(task)
        } else {
          // If status doesn't match any column, put in To Do
          newKanbanData["To Do"].push(task)
        }
      })

      setKanbanData(newKanbanData)
    }
  }, [tasksData])

  // Fetch users for assignment
  const { data: usersData } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      try {
        const response = await api.get("/users/")
        return Array.isArray(response.data) ? response.data : response.data.results || []
      } catch (error) {
        console.error("Error fetching users:", error)
        throw error
      }
    },
    enabled: permissions.canAssign,
  })

  

  // Fetch project members if projectId is provided
  const { data: projectMembersData } = useQuery({
    queryKey: ["project-members", projectId],
    queryFn: async () => {
      if (!projectId) return []
      try {
        const response = await api.get(`/projects/${projectId}/members/`)
        return response.data || []
      } catch (error) {
        console.error("Error fetching project members:", error)
        return []
      }
    },
    enabled: !!projectId && permissions.canAssign,
  })

  // Fetch projects for task creation/editing
  const { data: projectsData } = useQuery({
    queryKey: ["projects-minimal"],
    queryFn: async () => {
      try {
        const response = await api.get("/projects/", { params: { minimal: true } })
        return Array.isArray(response.data) ? response.data : response.data.results || []
      } catch (error) {
        console.error("Error fetching projects:", error)
        throw error
      }
    },
  })

  // Fetch epics for the project
  const { data: epicsData } = useQuery({
    queryKey: ["epics", projectId],
    queryFn: async () => {
      if (!projectId) return []
      try {
        const response = await api.get("/epics/", { params: { project: projectId } })
        return Array.isArray(response.data) ? response.data : response.data.results || []
      } catch (error) {
        console.error("Error fetching epics:", error)
        return []
      }
    },
    enabled: !!projectId,
  })

  // Fetch sprints for the project
  const { data: sprintsData } = useQuery({
    queryKey: ["sprints", projectId],
    queryFn: async () => {
      if (!projectId) return []
      try {
        const response = await api.get("/sprints/", { params: { project: projectId } })
        return Array.isArray(response.data) ? response.data : response.data.results || []
      } catch (error) {
        console.error("Error fetching sprints:", error)
        return []
      }
    },
    enabled: !!projectId,
  })

  

  // Create task mutation
  const createTaskMutation = useMutation({
    mutationFn: async (taskData) => {
      try {
        // Ensure all required fields are present
        const requiredFields = ["title", "status", "priority", "project"]
        const missingFields = requiredFields.filter((field) => !taskData[field])

        if (missingFields.length > 0) {
          throw new Error(`Missing required fields: ${missingFields.join(", ")}`)
        }

        console.log("Creating task with data:", taskData)
        const response = await api.post("/tasks/", taskData)
        return response.data
      } catch (error) {
        console.error("Error creating task:", error)
        if (error.response?.data) {
          console.error("API error response:", error.response.data)
          throw new Error(
            Object.entries(error.response.data)
              .map(([key, value]) => `${key}: ${value}`)
              .join(", "),
          )
        }
        throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["tasks"])
      setIsCreateModalOpen(false)
      toast.success("Task created successfully")
    },
    onError: (error) => {
      console.error("Task creation error:", error)
      toast.error(`Failed to create task: ${error.message}`)
      setApiError(error.message)
    },
  })

  // Update task mutation
  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      try {
        const response = await api.put(`/tasks/${id}/`, data)
        return response.data
      } catch (error) {
        console.error("Error updating task:", error)
        if (error.response?.data) {
          console.error("API error response:", error.response.data)
          throw new Error(
            Object.entries(error.response.data)
              .map(([key, value]) => `${key}: ${value}`)
              .join(", "),
          )
        }
        throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["tasks"])
      setIsEditModalOpen(false)
      toast.success("Task updated successfully")
    },
    onError: (error) => {
      console.error("Task update error:", error)
      toast.error(`Failed to update task: ${error.message}`)
      setApiError(error.message)
    },
  })

  // Delete task mutation
  const deleteTaskMutation = useMutation({
    mutationFn: async (id) => {
      try {
        await api.delete(`/tasks/${id}/`)
        return id
      } catch (error) {
        console.error("Error deleting task:", error)
        throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["tasks"])
      setSelectedTask(null)
      setIsDetailsModalOpen(false)
      toast.success("Task deleted successfully")
    },
    onError: (error) => {
      console.error("Task deletion error:", error)
      toast.error(`Failed to delete task: ${error.message}`)
    },
  })

  // Update task status mutation
  // const updateTaskStatusMutation = useMutation({
  //   mutationFn: async ({ id, status }) => {
  //     try {
  //       console.log("Updating task status:", id, status)
  //       const response = await api.patch(`/tasks/${id}/`, { status })
  //       return response.data
  //     } catch (error) {
  //       console.error("Error updating task status:", error)
  //       if (error.response?.status === 403) {
  //         toast.error("You don't have permission to update this task's status")
  //       }
  //       throw error
  //     }
  //   },
  //   onSuccess: () => {
  //     queryClient.invalidateQueries(["tasks"])
  //     toast.success("Task status updated")
  //   },
  //   onError: (error) => {
  //     console.error("Task status update error:", error)
  //     if (!error.response || error.response.status !== 403) {
  //       toast.error(`Failed to update task status: ${error.message}`)
  //     }
  //     refetchTasks() // Refetch to restore original state
  //   },
  // })
  // Update the mutationFn to use the change_status endpoint
const updateTaskStatusMutation = useMutation({
  mutationFn: async ({ id, status }) => {
    try {
      // Send POST to change_status endpoint
      const response = await api.post(`/tasks/${id}/change_status/`, { status });
      return response.data;
    } catch (error) {
      console.error("Error updating task status:", error);
      if (error.response?.status === 403) {
        toast.error("You don't have permission to update this task's status");
      }
      throw error;
    }
  },
  onSuccess: () => {
    queryClient.invalidateQueries(["tasks"]);
    toast.success("Task status updated");
  },
  onError: (error) => {
    console.error("Task status update error:", error);
    if (!error.response || error.response.status !== 403) {
      toast.error(`Failed to update task status: ${error.message}`);
    }
    refetchTasks();
  },
});
  // Handle filter changes
  const handleFilterChange = useCallback((name, value) => {
    setFilters((prev) => ({ ...prev, [name]: value }))
  }, [])

  // Handle task selection
  const handleSelectTask = useCallback((task) => {
    setSelectedTask(task)
    setIsDetailsModalOpen(true)
  }, [])

  // Handle task creation
  const handleCreateTask = useCallback(
    (data) => {
      setApiError(null)
      // Ensure project is set if projectId is available
      if (projectId && !data.project) {
        data.project = projectId
      }
      createTaskMutation.mutate(data)
    },
    [createTaskMutation, projectId],
  )

  // Handle task update
  const handleUpdateTask = useCallback(
    (data) => {
      setApiError(null)
      if (selectedTask) {
        updateTaskMutation.mutate({ id: selectedTask.id, data })
      }
    },
    [selectedTask, updateTaskMutation],
  )

  // Handle task deletion
  const handleDeleteTask = useCallback(
    (id) => {
      setConfirmDialog({
        isOpen: true,
        title: "Delete Task",
        message: "Are you sure you want to delete this task? This action cannot be undone.",
        onConfirm: () => {
          deleteTaskMutation.mutate(id)
          setConfirmDialog({ isOpen: false, title: "", message: "", onConfirm: null })
        },
        onCancel: () => setConfirmDialog({ isOpen: false, title: "", message: "", onConfirm: null })
      })
    },
    [deleteTaskMutation],
  )

  // Handle task status update
  const handleStatusChange = useCallback(
    (id, status) => {
      updateTaskStatusMutation.mutate({ id, status })
    },
    [updateTaskStatusMutation],
  )

  // Open edit modal
  const handleEditTask = useCallback((task) => {
    setApiError(null)
    setSelectedTask(task)
    setIsEditModalOpen(true)
  }, [])

  // Navigate back to projects
  const handleBackToProjects = useCallback(() => {
    navigate("/projects")
  }, [navigate])

  // Handle drag and drop
  const handleDragEnd = useCallback(
    (result) => {
      const { destination, source, draggableId } = result

      // If dropped outside a droppable area
      if (!destination) return

      // If dropped in the same position
      if (destination.droppableId === source.droppableId && destination.index === source.index) return

      // Get the task that was dragged
      const taskId = draggableId
      const newStatus = destination.droppableId

      // Optimistically update the UI
      const originalTasks = { ...kanbanData }

      try {
        // Move the task in the UI immediately for better UX
        setKanbanData((prev) => {
          const updatedData = { ...prev }
          const taskToMove = updatedData[source.droppableId].find((t) => t.id === taskId)

          if (taskToMove) {
            // Remove from source
            updatedData[source.droppableId] = updatedData[source.droppableId].filter((t) => t.id !== taskId)

            // Add to destination
            taskToMove.status = newStatus
            updatedData[newStatus] = [...updatedData[newStatus], taskToMove]
          }

          return updatedData
        })

        // Update the task status in the backend
        updateTaskStatusMutation.mutate(
          { id: taskId, status: newStatus },
          {
            onError: () => {
              // Restore original state on error
              setKanbanData(originalTasks)
            },
          },
        )
      } catch (error) {
        // Restore original state on error
        setKanbanData(originalTasks)
        console.error("Error in drag and drop:", error)
      }
    },
    [updateTaskStatusMutation, kanbanData],
  )

  // Filter users to only show project members if a project is selected
  const filteredUsers = useMemo(() => {
    if (!projectId || !projectMembersData || !usersData) return usersData || []

    // If we have project members data, filter users to only show members
    const memberIds = projectMembersData.map((member) => member.id)
    return usersData.filter((user) => memberIds.includes(user.id))
  }, [projectId, projectMembersData, usersData])

  return (
    <div className="container mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <button
            onClick={handleBackToProjects}
            className="text-blue-500 hover:text-blue-700 flex items-center mb-2 dark:text-blue-400 dark:hover:text-blue-300"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z"
                clipRule="evenodd"
              />
            </svg>
            Back to Projects
          </button>
          <h1 className="text-2xl font-bold dark:text-white">
            {projectId && projectData ? `Tasks for ${projectData.name}` : "All Tasks"}
          </h1>
        </div>
        <div className="flex space-x-2">
          {permissions.canCreate && (
            <button
              onClick={() => {
                setApiError(null)
                setIsCreateModalOpen(true)
              }}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 flex items-center"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
                <path
                  fillRule="evenodd"
                  d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z"
                  clipRule="evenodd"
                />
              </svg>
              Create Task
            </button>
          )}
        </div>
      </div>

      {/* Task Filters */}
      <TaskFilters
        filters={filters}
        onFilterChange={handleFilterChange}
        users={usersData || []}
        permissions={permissions}
        isKanban={true}
      />

      {/* Kanban Board */}
      {isLoadingTasks ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {["To Do", "In Progress", "Completed", "Blocked"].map((status) => (
            <div key={status} className="bg-gray-50 rounded-lg p-4 dark:bg-neutral-800">
              <h3 className="font-medium text-lg mb-4 text-center dark:text-white">{status}</h3>
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="bg-white rounded-lg p-4 shadow animate-pulse dark:bg-neutral-700">
                    <div className="h-4 bg-gray-200 rounded w-3/4 mb-2 dark:bg-neutral-600"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2 mb-2 dark:bg-neutral-600"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/4 dark:bg-neutral-600"></div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : isTasksError ? (
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 dark:bg-red-900 dark:border-red-800">
          <div className="flex flex-col items-center justify-center p-6">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-12 w-12 text-red-500 mb-4 dark:text-red-400"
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
            <h2 className="text-xl font-semibold text-red-700 mb-2 dark:text-red-300">Error Loading Tasks</h2>
            <p className="text-red-600 mb-4 dark:text-red-400">{tasksError?.message || "Failed to load tasks"}</p>
            <button onClick={() => refetchTasks()} className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700">
              Retry
            </button>
          </div>
        </div>
      ) : (
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {Object.entries(kanbanData).map(([status, tasks]) => (
              <Droppable key={status} droppableId={status}>
                {(provided, snapshot) => (
                  <KanbanColumn
                    status={status}
                    tasks={tasks}
                    provided={provided}
                    isDraggingOver={snapshot.isDraggingOver}
                    onSelectTask={handleSelectTask}
                    onEditTask={permissions.canEdit ? handleEditTask : null}
                    onDeleteTask={permissions.canDelete ? handleDeleteTask : null}
                    permissions={permissions}
                  />
                )}
              </Droppable>
            ))}
          </div>
        </DragDropContext>
      )}

      {/* Create Task Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl dark:bg-neutral-800">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold dark:text-white">Create New Task</h2>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-300 dark:hover:text-gray-100"
              >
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
            {apiError && (
              <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md dark:bg-red-900 dark:text-red-300">
                <p className="font-medium">Error:</p>
                <p>{apiError}</p>
              </div>
            )}
            <TaskForm
              users={filteredUsers || []}
              projects={projectsData || []}
              epics={epicsData || []}
              sprints={sprintsData || []}
              onSubmit={handleCreateTask}
              isLoading={createTaskMutation.isLoading}
              initialProjectId={projectId}
              permissions={permissions}
              projectMembers={projectMembersData || []}
            />
          </div>
        </div>
      )}

      {/* Edit Task Modal */}
      {isEditModalOpen && selectedTask && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-2xl dark:bg-neutral-800">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold dark:text-white">Edit Task</h2>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-300 dark:hover:text-gray-100"
              >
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
            {apiError && (
              <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-md dark:bg-red-900 dark:text-red-300">
                <p className="font-medium">Error:</p>
                <p>{apiError}</p>
              </div>
            )}
            <TaskForm
              task={selectedTask}
              users={filteredUsers || []}
              projects={projectsData || []}
              epics={epicsData || []}
              sprints={sprintsData || []}
              onSubmit={handleUpdateTask}
              isLoading={updateTaskMutation.isLoading}
              permissions={permissions}
              projectMembers={projectMembersData || []}
            />
          </div>
        </div>
      )}

      {/* Task Details Modal */}
      {isDetailsModalOpen && selectedTask && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-3xl dark:bg-neutral-800">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold dark:text-white">Task Details</h2>
              <button
                onClick={() => setIsDetailsModalOpen(false)}
                className="text-gray-500 hover:text-gray-700 dark:text-gray-300 dark:hover:text-gray-100"
              >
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
            <TaskDetails
              task={selectedTask}
              onEdit={permissions.canEdit ? handleEditTask : null}
              onDelete={permissions.canDelete ? handleDeleteTask : null}
              onStatusChange={permissions.canChangeStatus ? handleStatusChange : null}
              onClose={() => setIsDetailsModalOpen(false)}
              permissions={permissions}
            />
          </div>
        </div>
      )}

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm || (() => {})}
        onCancel={() => setConfirmDialog({ isOpen: false, title: "", message: "", onConfirm: null })}
        isLoading={deleteTaskMutation.isLoading}
      />
    </div>
  )
}

export default KanbanTaskPage
