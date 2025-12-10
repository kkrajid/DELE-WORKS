import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { sprintService, projectService } from '../services/api'
import { SprintCard, SprintForm } from '../features/agile/sprints'
import { ConfirmDialog } from '../shared/components'
import { toast } from 'react-toastify'

const SprintsPage = () => {
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingSprint, setEditingSprint] = useState(null)
  const [deletingSprint, setDeletingSprint] = useState(null)
  const queryClient = useQueryClient()

  const [projectFilter, setProjectFilter] = useState('')

  const { data: sprints, isLoading } = useQuery({
    queryKey: ['sprints', projectFilter],
    queryFn: async () => {
      const params = projectFilter ? { project: projectFilter } : {}
      const response = await sprintService.getAll(params)
      return response.data?.results || response.data || []
    }
  })

  const { data: projects } = useQuery({
    queryKey: ['projects'],
    queryFn: async () => {
      const response = await projectService.getProjects()
      return response.data?.results || response.data || []
    }
  })

  const createMutation = useMutation({
    mutationFn: sprintService.create,
    onSuccess: () => {
      queryClient.invalidateQueries(['sprints'])
      setIsCreateOpen(false)
      toast.success('Sprint created successfully!')
    },
    onError: (error) => {
      const errorData = error.response?.data || error.data || {}
      const message = errorData.error || errorData.message || 'Failed to create sprint'
      const code = errorData.code
      
      // Handle specific error codes
      if (code === 'invalid_dates') {
        toast.error('Sprint end date must be after start date')
      } else if (code === 'invalid_sprint_dates') {
        toast.error('Sprint dates must be within project dates')
      } else {
        toast.error(message)
      }
    }
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => sprintService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['sprints'])
      setEditingSprint(null)
      toast.success('Sprint updated successfully!')
    },
    onError: (error) => {
      const errorData = error.response?.data || error.data || {}
      const message = errorData.error || errorData.message || 'Failed to update sprint'
      const code = errorData.code
      
      // Handle specific error codes
      if (code === 'invalid_dates') {
        toast.error('Sprint end date must be after start date')
      } else if (code === 'invalid_sprint_dates') {
        toast.error('Sprint dates must be within project dates')
      } else {
        toast.error(message)
      }
    }
  })

  const deleteMutation = useMutation({
    mutationFn: sprintService.delete,
    onSuccess: () => {
      queryClient.invalidateQueries(['sprints'])
      setDeletingSprint(null)
      toast.success('Sprint deleted successfully!')
    },
    onError: (error) => {
      toast.error(error.response?.data?.error || 'Failed to delete sprint')
    }
  })

  const startMutation = useMutation({
    mutationFn: (id) => sprintService.start(id),
    onSuccess: (data) => {
      queryClient.invalidateQueries(['sprints'])
      toast.success(data.data?.message || 'Sprint started successfully!')
    },
    onError: (error) => {
      const errorData = error.response?.data || error.data || {}
      const message = errorData.error || errorData.message || 'Failed to start sprint'
      const code = errorData.code
      
      // Handle specific error codes
      if (code === 'sprint_not_started') {
        toast.error('Cannot start a sprint before its start date')
      } else if (code === 'active_sprint_exists') {
        toast.error('There is already an active sprint for this project')
      } else if (code === 'sprint_completed') {
        toast.error('Cannot start a completed sprint')
      } else {
        toast.error(message)
      }
    }
  })

  const completeMutation = useMutation({
    mutationFn: (id) => sprintService.complete(id),
    onSuccess: (data) => {
      queryClient.invalidateQueries(['sprints'])
      queryClient.invalidateQueries(['tasks']) // Invalidate tasks as incomplete ones are moved
      const incompleteCount = data.data?.incomplete_tasks_moved || 0
      toast.success(
        incompleteCount > 0
          ? `Sprint completed! ${incompleteCount} incomplete task(s) moved to backlog.`
          : 'Sprint completed successfully!'
      )
    },
    onError: (error) => {
      const errorData = error.response?.data || error.data || {}
      const message = errorData.error || errorData.message || 'Failed to complete sprint'
      const code = errorData.code
      
      // Handle specific error codes
      if (code === 'sprint_not_active') {
        toast.error('Can only complete active sprints')
      } else {
        toast.error(message)
      }
    }
  })

  const handleCreate = (data) => {
    createMutation.mutate(data)
  }

  const handleUpdate = (data) => {
    updateMutation.mutate({ id: editingSprint.id, data })
  }

  const handleDelete = () => {
    if (deletingSprint) {
      deleteMutation.mutate(deletingSprint.id)
    }
  }

  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null, type: 'info' })

  const handleStart = (sprint) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Start Sprint',
      message: `Are you sure you want to start "${sprint.name}"? This will make it the active sprint for the project.`,
      type: 'info',
      onConfirm: () => {
        startMutation.mutate(sprint.id)
        setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'info' })
      }
    })
  }

  const handleComplete = (sprint) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Complete Sprint',
      message: `Are you sure you want to complete "${sprint.name}"? Incomplete tasks will be moved back to the backlog.`,
      type: 'warning',
      onConfirm: () => {
        completeMutation.mutate(sprint.id)
        setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'info' })
      }
    })
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Sprints</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">Manage your project sprints</p>
        </div>
        <button
          onClick={() => setIsCreateOpen(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center space-x-2"
        >
          <span>+</span>
          <span>Create Sprint</span>
        </button>
      </div>

      {/* Project Filter */}
      {projects && projects.length > 0 && (
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Filter by Project
          </label>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="w-full md:w-64 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
          >
            <option value="">All Projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        </div>
      ) : sprints && sprints.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {sprints.map(sprint => (
            <SprintCard
              key={sprint.id}
              sprint={sprint}
              onStart={handleStart}
              onComplete={handleComplete}
              onEdit={setEditingSprint}
              onDelete={setDeletingSprint}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-gray-500 dark:text-gray-400 text-lg">No sprints found</p>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="mt-4 text-blue-600 hover:text-blue-700"
          >
            Create your first sprint
          </button>
        </div>
      )}

      {/* Create Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">Create New Sprint</h2>
            <SprintForm
              projects={projects}
              onSubmit={handleCreate}
              isLoading={createMutation.isLoading}
              onCancel={() => setIsCreateOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingSprint && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">Edit Sprint</h2>
            <SprintForm
              sprint={editingSprint}
              projects={projects}
              onSubmit={handleUpdate}
              isLoading={updateMutation.isLoading}
              onCancel={() => setEditingSprint(null)}
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingSprint && (
        <ConfirmDialog
          isOpen={true}
          title="Delete Sprint"
          message={`Are you sure you want to delete "${deletingSprint.name}"? This action cannot be undone.`}
          onConfirm={handleDelete}
          onCancel={() => setDeletingSprint(null)}
          isLoading={deleteMutation.isLoading}
        />
      )}

      {/* Action Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm || (() => {})}
        onCancel={() => setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'info' })}
        type={confirmDialog.type}
        isLoading={startMutation.isLoading || completeMutation.isLoading}
      />
    </div>
  )
}

export default SprintsPage

