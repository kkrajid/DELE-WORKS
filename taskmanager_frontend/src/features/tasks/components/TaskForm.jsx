"use client"

import { useState, useEffect, memo } from "react"
import { toast } from "react-hot-toast"

const TaskForm = memo(({ task, users, projects, epics = [], sprints = [], onSubmit, isLoading, initialProjectId, permissions, projectMembers = [] }) => {
  const [formData, setFormData] = useState({
    title: "",
    description: "",
    status: "To Do",
    priority: 2, // Integer: 1=Low, 2=Medium, 3=High, 4=Critical
    due_date: "",
    estimated_hours: "",
    project: initialProjectId || "",
    assigned_to: "",
    story_points: "",
    task_type: "task", // story, bug, task, subtask
    epic: "",
    sprint: "",
  })

  // Initialize form with task data if editing
  useEffect(() => {
    if (task) {
      // Handle nested objects for project, epic, sprint, assigned_to
      const getProjectId = (project) => {
        if (!project) return initialProjectId || ""
        return typeof project === 'object' ? project.id : project
      }
      
      const getEpicId = (epic) => {
        if (!epic) return ""
        return typeof epic === 'object' ? epic.id : epic
      }
      
      const getSprintId = (sprint) => {
        if (!sprint) return ""
        return typeof sprint === 'object' ? sprint.id : sprint
      }
      
      const getAssignedToId = (assignedTo) => {
        if (!assignedTo) return ""
        return typeof assignedTo === 'object' ? assignedTo.id : assignedTo
      }
      
      setFormData({
        title: task.title || "",
        description: task.description || "",
        status: task.status || "To Do",
        priority: task.priority || 2, // Integer: 1=Low, 2=Medium, 3=High, 4=Critical
        due_date: task.due_date ? (task.due_date.split('T')[0] || task.due_date) : "",
        estimated_hours: task.estimated_hours || "",
        project: getProjectId(task.project),
        assigned_to: getAssignedToId(task.assigned_to),
        story_points: task.story_points || "",
        task_type: task.task_type || "task",
        epic: getEpicId(task.epic),
        sprint: getSprintId(task.sprint),
      })
    } else {
      // Reset form for new task
      setFormData({
        title: "",
        description: "",
        status: "To Do",
        priority: 2, // Default to Medium
        due_date: "",
        estimated_hours: "",
        project: initialProjectId || "",
        assigned_to: "",
        story_points: "",
        task_type: "task",
        epic: "",
        sprint: "",
      })
    }
  }, [task, initialProjectId])

  const handleChange = (e) => {
    const { name, value, type } = e.target

    // Handle numeric fields
    if (type === "number") {
      setFormData((prev) => ({
        ...prev,
        [name]: value === "" ? "" : Number.parseFloat(value),
      }))
    } else if (name === "priority") {
      // Priority is integer
      setFormData((prev) => ({
        ...prev,
        [name]: value === "" ? 2 : parseInt(value, 10),
      }))
    } else {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
      }))
    }

    // Clear assigned_to, epic, and sprint if project changes (to prevent validation errors)
    if (name === "project" && value !== formData.project) {
      setFormData((prev) => ({
        ...prev,
        [name]: value,
        assigned_to: "", // Reset assigned user when project changes
        epic: "", // Clear epic when project changes
        sprint: "", // Clear sprint when project changes
      }))
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    // Create a copy of the form data for submission
    const submissionData = { ...formData }

    // Ensure required fields are present
    if (!submissionData.title) {
      toast.error("Task title is required")
      return
    }

    if (!submissionData.project && !initialProjectId) {
      toast.error("Project is required")
      return
    }

    // Set project from initialProjectId if available
    if (!submissionData.project && initialProjectId) {
      submissionData.project = initialProjectId
    }

    // Get selected project for validation
    const selectedProject = projects.find(p => String(p.id) === String(submissionData.project))
    if (!selectedProject) {
      toast.error("Please select a valid project")
      return
    }

    // Validate due date is within project dates
    if (submissionData.due_date && selectedProject.start_date && selectedProject.end_date) {
      const dueDate = new Date(submissionData.due_date)
      const startDate = new Date(selectedProject.start_date)
      const endDate = new Date(selectedProject.end_date)
      
      if (dueDate < startDate || dueDate > endDate) {
        toast.error(`Due date must be between ${startDate.toLocaleDateString()} and ${endDate.toLocaleDateString()}`)
        return
      }
    }

    // Validate assigned user is a project member (if assigned)
    if (submissionData.assigned_to) {
      const assignedUserId = String(submissionData.assigned_to)
      // Use projectMembers if available, otherwise check if user is in the users list
      const membersToCheck = projectMembers.length > 0 ? projectMembers : users
      const isMember = membersToCheck.some(member => 
        String(member.id) === assignedUserId || String(member) === assignedUserId
      )
      if (!isMember) {
        toast.error("Assigned user must be a member of the selected project")
        return
      }
    }

    // Validate epic belongs to selected project
    if (submissionData.epic && submissionData.project) {
      const selectedEpic = epics.find(epic => String(epic.id) === String(submissionData.epic))
      if (selectedEpic) {
        const epicProjectId = typeof selectedEpic.project === 'object' ? selectedEpic.project?.id : selectedEpic.project
        if (String(epicProjectId) !== String(submissionData.project)) {
          toast.error("Selected epic does not belong to the selected project")
          return
        }
      }
    }

    // Validate sprint belongs to selected project
    if (submissionData.sprint && submissionData.project) {
      const selectedSprint = sprints.find(sprint => String(sprint.id) === String(submissionData.sprint))
      if (selectedSprint) {
        const sprintProjectId = typeof selectedSprint.project === 'object' ? selectedSprint.project?.id : selectedSprint.project
        if (String(sprintProjectId) !== String(submissionData.project)) {
          toast.error("Selected sprint does not belong to the selected project")
          return
        }
        // Check if task is already in another active sprint (only for updates)
        if (task && selectedSprint.status === 'active') {
          // This validation would require checking the task's current sprint
          // Backend will handle this validation
        }
      }
    }

    // Remove empty fields to prevent validation errors
    Object.keys(submissionData).forEach((key) => {
      if (submissionData[key] === "") {
        delete submissionData[key]
      }
    })

    onSubmit(submissionData)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4">
        {/* Title */}
        <div className="space-y-2">
          <label htmlFor="title" className="block text-sm font-medium dark:text-gray-300">
            Task Title <span className="text-red-500">*</span>
          </label>
          <input
            id="title"
            name="title"
            value={formData.title}
            onChange={handleChange}
            className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
            required
          />
        </div>

        {/* Description */}
        <div className="space-y-2">
          <label htmlFor="description" className="block text-sm font-medium dark:text-gray-300">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            rows={3}
            className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
          />
        </div>

        {/* Project and Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="project" className="block text-sm font-medium dark:text-gray-300">
              Project <span className="text-red-500">*</span>
            </label>
            <select
              id="project"
              name="project"
              value={formData.project}
              onChange={handleChange}
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
              required
              disabled={!!initialProjectId}
            >
              <option value="">Select Project</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="status" className="block text-sm font-medium dark:text-gray-300">
              Status <span className="text-red-500">*</span>
            </label>
            <select
              id="status"
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
              required
            >
              <option value="To Do">To Do</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
              <option value="Blocked">Blocked</option>
            </select>
          </div>
        </div>

        {/* Priority and Due Date */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="priority" className="block text-sm font-medium dark:text-gray-300">
              Priority <span className="text-red-500">*</span>
            </label>
            <select
              id="priority"
              name="priority"
              value={formData.priority}
              onChange={handleChange}
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
              required
            >
              <option value={1}>Low</option>
              <option value={2}>Medium</option>
              <option value={3}>High</option>
              <option value={4}>Critical</option>
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="due_date" className="block text-sm font-medium dark:text-gray-300">
              Due Date
            </label>
            <input
              id="due_date"
              name="due_date"
              type="date"
              value={formData.due_date}
              onChange={handleChange}
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
            />
          </div>
        </div>

        {/* Assigned To and Estimated Hours */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {permissions?.canAssign && (
            <div className="space-y-2">
              <label htmlFor="assigned_to" className="block text-sm font-medium dark:text-gray-300">
                Assigned To
                {formData.project && (
                  <span className="text-xs text-gray-500 ml-2 dark:text-gray-400">(Must be a project member)</span>
                )}
              </label>
              <select
                id="assigned_to"
                name="assigned_to"
                value={formData.assigned_to}
                onChange={handleChange}
                className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
                disabled={!formData.project} // Disable if no project selected
              >
                <option value="">Unassigned</option>
                {/* Filter users to only show project members when project is selected */}
                {(formData.project && projectMembers.length > 0
                  ? projectMembers
                  : users
                ).map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.username}
                  </option>
                ))}
              </select>
              {!formData.project && (
                <p className="text-sm text-amber-600 dark:text-amber-400">Select a project first to assign users</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <label htmlFor="estimated_hours" className="block text-sm font-medium dark:text-gray-300">
              Estimated Hours
            </label>
            <input
              id="estimated_hours"
              name="estimated_hours"
              type="number"
              min="0"
              step="0.5"
              value={formData.estimated_hours}
              onChange={handleChange}
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
            />
          </div>
        </div>

        {/* Story Points and Task Type */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="story_points" className="block text-sm font-medium dark:text-gray-300">
              Story Points
            </label>
            <input
              id="story_points"
              name="story_points"
              type="number"
              min="1"
              max="100"
              value={formData.story_points}
              onChange={handleChange}
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
              placeholder="1-100"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="task_type" className="block text-sm font-medium dark:text-gray-300">
              Task Type
            </label>
            <select
              id="task_type"
              name="task_type"
              value={formData.task_type}
              onChange={handleChange}
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
            >
              <option value="task">Task</option>
              <option value="story">Story</option>
              <option value="bug">Bug</option>
              <option value="subtask">Sub-task</option>
            </select>
          </div>
        </div>

        {/* Epic and Sprint (only show if project is selected) */}
        {formData.project && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="epic" className="block text-sm font-medium dark:text-gray-300">
                Epic
              </label>
              <select
                id="epic"
                name="epic"
                value={formData.epic}
                onChange={handleChange}
                className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
              >
                <option value="">No Epic</option>
                {epics
                  .filter(epic => {
                    // Handle both nested project object and direct project ID
                    const epicProjectId = typeof epic.project === 'object' ? epic.project?.id : epic.project
                    return epicProjectId === formData.project || epicProjectId === String(formData.project)
                  })
                  .map(epic => (
                    <option key={epic.id} value={epic.id}>
                      {epic.title}
                    </option>
                  ))}
              </select>
            </div>

            <div className="space-y-2">
              <label htmlFor="sprint" className="block text-sm font-medium dark:text-gray-300">
                Sprint
              </label>
              <select
                id="sprint"
                name="sprint"
                value={formData.sprint}
                onChange={handleChange}
                className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
              >
                <option value="">No Sprint</option>
                {sprints
                  .filter(sprint => {
                    // Handle both nested project object and direct project ID
                    const sprintProjectId = typeof sprint.project === 'object' ? sprint.project?.id : sprint.project
                    return sprintProjectId === formData.project || sprintProjectId === String(formData.project)
                  })
                  .map(sprint => (
                    <option key={sprint.id} value={sprint.id}>
                      {sprint.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        )}
      </div>

      <div className="flex justify-end space-x-2">
        <button
          type="submit"
          disabled={isLoading}
          className="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 disabled:bg-blue-300 disabled:cursor-not-allowed"
        >
          {isLoading ? "Saving..." : task ? "Update Task" : "Create Task"}
        </button>
      </div>
    </form>
  )
})

TaskForm.displayName = "TaskForm"

export default TaskForm
