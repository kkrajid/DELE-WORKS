import { memo, useState } from "react"
import { format } from "date-fns"
import { getPriorityLabel, getPriorityColor } from "../../../shared/utils/priority"
import { ConfirmDialog } from "../../../shared/components"

const TaskDetails = memo(({ task, onEdit, onDelete, onStatusChange, onClose, permissions }) => {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  // Get status badge color
  const getStatusColor = (status) => {
    switch (status) {
      case "To Do":
      case "Pending":
        return { backgroundColor: '#FFF8E1', color: '#FFB74D' } // Orange-ish
      case "In Progress":
        return { backgroundColor: '#FFF8E1', color: '#FFD166' } // Mustard/yellow
      case "Completed":
        return { backgroundColor: '#D5F4E6', color: '#089949' } // Green for success
      case "Blocked":
      case "Paused":
        return { backgroundColor: '#F4E6FF', color: '#9B59B6' } // Purple for paused
      case "Overdue":
        return { backgroundColor: '#FFE5E5', color: '#E74C3C' } // Red for overdue
      default:
        return { backgroundColor: '#FAFAFA', color: '#6C757D' } // Gray
    }
  }

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return "Not set"
    return format(new Date(dateString), "PPP")
  }

  // Status options
  const statusOptions = ["To Do", "In Progress", "Completed", "Blocked"]

  return (
    <div className="space-y-6">
      {/* Header with title and actions */}
      <div className="flex justify-between items-start">
        <h1 className="text-2xl font-bold">{task.title}</h1>
        <div className="flex space-x-2">
          {permissions.canChangeStatus && (
            <select
              value={task.status}
              onChange={(e) => onStatusChange(task.id, e.target.value)}
              className="px-3 py-1 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          )}

          {onEdit && (
            <button
              onClick={() => {
                onEdit(task)
                onClose()
              }}
              className="px-3 py-1 bg-blue-500 text-white rounded-md hover:bg-blue-600"
            >
              Edit
            </button>
          )}

          {onDelete && (
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="px-3 py-1 bg-red-500 text-white rounded-md hover:bg-red-600"
            >
              Delete
            </button>
          )}
        </div>
      </div>

      {/* Status and priority badges */}
      <div className="flex flex-wrap gap-2">
        <span className="px-3 py-1 text-sm rounded-full" style={getStatusColor(task.status)}>{task.status}</span>
        <span className={`px-3 py-1 text-sm rounded-full ${getPriorityColor(task.priority)}`}>
          {getPriorityLabel(task.priority)} Priority
        </span>
        {task.task_type && (
          <span className="px-3 py-1 text-sm rounded-full bg-blue-100 text-blue-800 capitalize">
            {task.task_type}
          </span>
        )}
        {task.story_points && (
          <span className="px-3 py-1 text-sm rounded-full bg-indigo-100 text-indigo-800">
            {task.story_points} SP
          </span>
        )}
      </div>

      {/* Description */}
      <div>
        <h2 className="text-lg font-semibold mb-2">Description</h2>
        <div className="bg-gray-50 p-4 rounded-md">
          {task.description ? (
            <p className="whitespace-pre-wrap">{task.description}</p>
          ) : (
            <p className="text-gray-500 italic">No description provided</p>
          )}
        </div>
      </div>

      {/* Task details grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <h2 className="text-lg font-semibold mb-2">Task Details</h2>
          <div className="bg-gray-50 p-4 rounded-md space-y-3">
            <div>
              <span className="text-sm text-gray-500 block">Project</span>
              <span>{task.project_name || "Not assigned to a project"}</span>
            </div>

            <div>
              <span className="text-sm text-gray-500 block">Due Date</span>
              <span>{formatDate(task.due_date)}</span>
            </div>

            <div>
              <span className="text-sm text-gray-500 block">Estimated Hours</span>
              <span>{task.estimated_hours ? `${task.estimated_hours} hours` : "Not estimated"}</span>
            </div>

            {task.story_points && (
              <div>
                <span className="text-sm text-gray-500 block">Story Points</span>
                <span>{task.story_points}</span>
              </div>
            )}

            {task.task_type && (
              <div>
                <span className="text-sm text-gray-500 block">Task Type</span>
                <span className="capitalize">{task.task_type}</span>
              </div>
            )}

            {task.epic && (
              <div>
                <span className="text-sm text-gray-500 block">Epic</span>
                <span>{task.epic_title || task.epic}</span>
              </div>
            )}

            {task.sprint && (
              <div>
                <span className="text-sm text-gray-500 block">Sprint</span>
                <span>{task.sprint_name || task.sprint}</span>
              </div>
            )}
          </div>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-2">Assignment</h2>
          <div className="bg-gray-50 p-4 rounded-md space-y-3">
            <div>
              <span className="text-sm text-gray-500 block">Assigned To</span>
              <span>{task.assigned_to_name || "Unassigned"}</span>
            </div>

            <div>
              <span className="text-sm text-gray-500 block">Created By</span>
              <span>{task.created_by_name || "Unknown"}</span>
            </div>

            <div>
              <span className="text-sm text-gray-500 block">Created On</span>
              <span>{formatDate(task.created_at)}</span>
            </div>

            {task.updated_at && (
              <div>
                <span className="text-sm text-gray-500 block">Last Updated</span>
                <span>{formatDate(task.updated_at)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Comments section placeholder - could be implemented in the future */}
      <div>
        <h2 className="text-lg font-semibold mb-2">Comments</h2>
        <div className="bg-gray-50 p-4 rounded-md">
          <p className="text-gray-500 italic">No comments yet</p>
        </div>
      </div>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        title="Delete Task"
        message={`Are you sure you want to delete "${task.title}"? This action cannot be undone.`}
        onConfirm={() => {
          onDelete(task.id)
          onClose()
          setShowDeleteConfirm(false)
        }}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  )
})

TaskDetails.displayName = "TaskDetails"

export default TaskDetails
