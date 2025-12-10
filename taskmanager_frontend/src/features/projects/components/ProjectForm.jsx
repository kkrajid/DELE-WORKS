import { useState, useEffect, useCallback, memo } from "react"
import { MultiSelect } from "../../../shared/components"

const ProjectForm = ({ project, users, onSubmit, isLoading }) => {
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    start_date: "",
    end_date: "",
    members: [],
    is_active: true,
  })
  
  const [errors, setErrors] = useState({})

  // Initialize form with project data if editing
  useEffect(() => {
    if (project) {
      // Handle date formatting - split 'T' if present
      const formatDate = (dateStr) => {
        if (!dateStr) return ''
        return dateStr.split('T')[0]
      }
      
      // Handle members - extract IDs if they're objects
      const getMemberIds = (members) => {
        if (!members || !Array.isArray(members)) return []
        return members.map(member => typeof member === 'object' ? member.id : member)
      }
      
      setFormData({
        name: project.name || "",
        description: project.description || "",
        start_date: formatDate(project.start_date),
        end_date: formatDate(project.end_date),
        members: getMemberIds(project.members),
        is_active: project.is_active !== undefined ? project.is_active : true,
      })
    }
  }, [project])

  const handleChange = useCallback((e) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }))
  }, [])

  const handleMembersChange = useCallback((selectedMembers) => {
    setFormData((prev) => ({
      ...prev,
      members: selectedMembers,
    }))
  }, [])

  const handleSubmit = useCallback(
    (e) => {
      e.preventDefault()
      
      // Validation
      const newErrors = {}
      
      if (!formData.name.trim()) {
        newErrors.name = "Project name is required"
      }
      
      // Validate dates are required
      if (!formData.start_date) {
        newErrors.start_date = "Start date is required"
      }
      if (!formData.end_date) {
        newErrors.end_date = "End date is required"
      }
      
      // Validate end date is after start date
      if (formData.start_date && formData.end_date) {
        if (new Date(formData.end_date) < new Date(formData.start_date)) {
          newErrors.end_date = "End date must be after start date"
        }
      }
      
      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors)
        return
      }
      
      setErrors({})
      onSubmit(formData)
      
      // Reset form if creating new project
      if (!project) {
        setFormData({
          name: "",
          description: "",
          start_date: "",
          end_date: "",
          members: [],
          is_active: true,
        })
      }
    },
    [formData, onSubmit, project],
  )

  // Transform users array to options format for MultiSelect
  const memberOptions = users.map((user) => ({
    value: user.id,
    label: `${user.username} (${user.email})`,
  }))

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4">
        <div className="space-y-2">
          <label htmlFor="name" className="block text-sm font-medium">
            Project Name
          </label>
          <input
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            className={`w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
              errors.name ? 'border-red-500' : ''
            }`}
            required
          />
          {errors.name && <p className="text-red-500 text-sm mt-1">{errors.name}</p>}
        </div>

        <div className="space-y-2">
          <label htmlFor="description" className="block text-sm font-medium">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            rows={3}
            className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="start_date" className="block text-sm font-medium">
              Start Date
            </label>
            <input
              id="start_date"
              name="start_date"
              type="date"
              value={formData.start_date}
              onChange={handleChange}
              className={`w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.start_date ? 'border-red-500' : ''
              }`}
              required
            />
            {errors.start_date && <p className="text-red-500 text-sm mt-1">{errors.start_date}</p>}
          </div>

          <div className="space-y-2">
            <label htmlFor="end_date" className="block text-sm font-medium">
              End Date
            </label>
            <input
              id="end_date"
              name="end_date"
              type="date"
              value={formData.end_date}
              onChange={handleChange}
              className={`w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                errors.end_date ? 'border-red-500' : ''
              }`}
              required
            />
            {errors.end_date && <p className="text-red-500 text-sm mt-1">{errors.end_date}</p>}
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="members" className="block text-sm font-medium">
            Project Members
          </label>
          <MultiSelect
            options={memberOptions}
            selected={formData.members}
            onChange={handleMembersChange}
            placeholder="Select members..."
          />
        </div>

        <div className="flex items-center space-x-2">
          <input
            type="checkbox"
            id="is_active"
            name="is_active"
            checked={formData.is_active}
            onChange={handleChange}
            className="h-4 w-4 rounded border-gray-300"
          />
          <label htmlFor="is_active" className="text-sm font-medium">
            Active Project
          </label>
        </div>
      </div>

      <div className="flex justify-end space-x-2">
        <button
          type="submit"
          disabled={isLoading}
          className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:bg-blue-300 disabled:cursor-not-allowed"
        >
          {isLoading ? "Saving..." : project ? "Update Project" : "Create Project"}
        </button>
      </div>
    </form>
  )
}

export default memo(ProjectForm)
