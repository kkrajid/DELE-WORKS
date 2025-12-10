import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { epicService, projectService } from '../services/api'
import { EpicCard, EpicForm } from '../features/agile/epics'
import { ConfirmDialog } from '../shared/components'
import { toast } from 'react-toastify'

const EpicsPage = () => {
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [editingEpic, setEditingEpic] = useState(null)
  const [deletingEpic, setDeletingEpic] = useState(null)
  const queryClient = useQueryClient()

  const [projectFilter, setProjectFilter] = useState('')

  const { data: epics, isLoading } = useQuery({
    queryKey: ['epics', projectFilter],
    queryFn: async () => {
      const params = projectFilter ? { project: projectFilter } : {}
      const response = await epicService.getAll(params)
      return response.data?.results || response.data || []
    }
  })

  const { data: projects } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectService.getProjects().then(res => res.data.results || res.data)
  })

  const createMutation = useMutation({
    mutationFn: epicService.create,
    onSuccess: () => {
      queryClient.invalidateQueries(['epics'])
      setIsCreateOpen(false)
      toast.success('Epic created successfully!')
    },
    onError: (error) => {
      const errorData = error.response?.data || error.data || {}
      const message = errorData.error || errorData.message || 'Failed to create epic'
      const code = errorData.code
      
      // Handle specific error codes
      if (code === 'invalid_dates') {
        toast.error('Epic end date must be after start date')
      } else if (code === 'invalid_epic_dates') {
        toast.error('Epic dates must be within project dates')
      } else {
        toast.error(message)
      }
    }
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => epicService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['epics'])
      setEditingEpic(null)
      toast.success('Epic updated successfully!')
    },
    onError: (error) => {
      const errorData = error.response?.data || error.data || {}
      const message = errorData.error || errorData.message || 'Failed to update epic'
      const code = errorData.code
      
      // Handle specific error codes
      if (code === 'invalid_dates') {
        toast.error('Epic end date must be after start date')
      } else if (code === 'invalid_epic_dates') {
        toast.error('Epic dates must be within project dates')
      } else {
        toast.error(message)
      }
    }
  })

  const deleteMutation = useMutation({
    mutationFn: epicService.delete,
    onSuccess: () => {
      queryClient.invalidateQueries(['epics'])
      setDeletingEpic(null)
      toast.success('Epic deleted successfully!')
    },
    onError: (error) => {
      toast.error(error.response?.data?.error || 'Failed to delete epic')
    }
  })

  const handleCreate = (data) => {
    createMutation.mutate(data)
  }

  const handleUpdate = (data) => {
    updateMutation.mutate({ id: editingEpic.id, data })
  }

  const handleDelete = () => {
    if (deletingEpic) {
      deleteMutation.mutate(deletingEpic.id)
    }
  }

  return (
    <div className="container mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Epics</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">Manage your project epics</p>
        </div>
        <button
          onClick={() => setIsCreateOpen(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center space-x-2"
        >
          <span>+</span>
          <span>Create Epic</span>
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
      ) : epics && epics.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {epics.map(epic => (
            <EpicCard
              key={epic.id}
              epic={epic}
              onEdit={setEditingEpic}
              onDelete={setDeletingEpic}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-gray-500 dark:text-gray-400 text-lg">No epics found</p>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="mt-4 text-blue-600 hover:text-blue-700"
          >
            Create your first epic
          </button>
        </div>
      )}

      {/* Create Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">Create New Epic</h2>
            <EpicForm
              projects={projects}
              onSubmit={handleCreate}
              isLoading={createMutation.isLoading}
              onCancel={() => setIsCreateOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingEpic && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-semibold mb-4 text-gray-900 dark:text-white">Edit Epic</h2>
            <EpicForm
              epic={editingEpic}
              projects={projects}
              onSubmit={handleUpdate}
              isLoading={updateMutation.isLoading}
              onCancel={() => setEditingEpic(null)}
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingEpic && (
        <ConfirmDialog
          isOpen={true}
          title="Delete Epic"
          message={`Are you sure you want to delete "${deletingEpic.title}"? This action cannot be undone.`}
          onConfirm={handleDelete}
          onCancel={() => setDeletingEpic(null)}
          isLoading={deleteMutation.isLoading}
        />
      )}
    </div>
  )
}

export default EpicsPage
