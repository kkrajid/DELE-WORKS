import { useState, useEffect } from 'react'

const EpicForm = ({ epic, projects, onSubmit, isLoading, onCancel }) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    project: '',
    status: 'To Do',
    color: '#1976d2',
    start_date: '',
    end_date: '',
  })

  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (epic) {
      // Handle date formatting - split 'T' if present
      const formatDate = (dateStr) => {
        if (!dateStr) return ''
        return dateStr.split('T')[0]
      }
      
      setFormData({
        title: epic.title || '',
        description: epic.description || '',
        project: typeof epic.project === 'object' ? epic.project.id : epic.project || '',
        status: epic.status || 'To Do',
        color: epic.color || '#1976d2',
        start_date: formatDate(epic.start_date),
        end_date: formatDate(epic.end_date),
      })
    }
  }, [epic])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    // Clear error for this field
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }))
    }
  }

  const validate = () => {
    const newErrors = {}
    if (!formData.title.trim()) {
      newErrors.title = 'Title is required'
    }
    if (!formData.project) {
      newErrors.project = 'Project is required'
    }
    
    // Get selected project for date validation
    const selectedProject = projects?.find(p => String(p.id) === String(formData.project))
    
    if (selectedProject) {
      // Validate dates are within project dates
      if (formData.start_date && formData.end_date) {
        const startDate = new Date(formData.start_date)
        const endDate = new Date(formData.end_date)
        const projectStartDate = new Date(selectedProject.start_date)
        const projectEndDate = new Date(selectedProject.end_date)
        
        if (endDate < startDate) {
          newErrors.end_date = 'End date must be after start date'
        } else {
          if (startDate < projectStartDate || endDate > projectEndDate) {
            newErrors.end_date = `Dates must be within project dates (${projectStartDate.toLocaleDateString()} - ${projectEndDate.toLocaleDateString()})`
          }
        }
      } else if (formData.start_date) {
        const startDate = new Date(formData.start_date)
        const projectStartDate = new Date(selectedProject.start_date)
        const projectEndDate = new Date(selectedProject.end_date)
        
        if (startDate < projectStartDate || startDate > projectEndDate) {
          newErrors.start_date = `Start date must be within project dates (${projectStartDate.toLocaleDateString()} - ${projectEndDate.toLocaleDateString()})`
        }
      } else if (formData.end_date) {
        const endDate = new Date(formData.end_date)
        const projectStartDate = new Date(selectedProject.start_date)
        const projectEndDate = new Date(selectedProject.end_date)
        
        if (endDate < projectStartDate || endDate > projectEndDate) {
          newErrors.end_date = `End date must be within project dates (${projectStartDate.toLocaleDateString()} - ${projectEndDate.toLocaleDateString()})`
        }
      }
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (validate()) {
      onSubmit(formData)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Title */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Title *
        </label>
        <input
          type="text"
          name="title"
          value={formData.title}
          onChange={handleChange}
          className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white ${
            errors.title ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
          }`}
          placeholder="Enter epic title"
        />
        {errors.title && <p className="mt-1 text-sm text-red-500">{errors.title}</p>}
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Description
        </label>
        <textarea
          name="description"
          value={formData.description}
          onChange={handleChange}
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
          placeholder="Enter epic description"
        />
      </div>

      {/* Project */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
          Project *
        </label>
        <select
          name="project"
          value={formData.project}
          onChange={handleChange}
          className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white ${
            errors.project ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
          }`}
        >
          <option value="">Select project</option>
          {projects?.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
        {errors.project && <p className="mt-1 text-sm text-red-500">{errors.project}</p>}
      </div>

      {/* Status and Color */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Status
          </label>
          <select
            name="status"
            value={formData.status}
            onChange={handleChange}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white"
          >
            <option value="To Do">To Do</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Color
          </label>
          <input
            type="color"
            name="color"
            value={formData.color}
            onChange={handleChange}
            className="w-full h-10 px-1 py-1 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Dates */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Start Date
          </label>
          <input
            type="date"
            name="start_date"
            value={formData.start_date}
            onChange={handleChange}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white ${
              errors.start_date ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
            }`}
          />
          {errors.start_date && <p className="mt-1 text-sm text-red-500">{errors.start_date}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            End Date
          </label>
          <input
            type="date"
            name="end_date"
            value={formData.end_date}
            onChange={handleChange}
            className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700 dark:text-white ${
              errors.end_date ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
            }`}
          />
          {errors.end_date && <p className="mt-1 text-sm text-red-500">{errors.end_date}</p>}
        </div>
      </div>

      {/* Buttons */}
      <div className="flex justify-end space-x-3 pt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isLoading}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? 'Saving...' : epic ? 'Update Epic' : 'Create Epic'}
        </button>
      </div>
    </form>
  )
}

export default EpicForm

