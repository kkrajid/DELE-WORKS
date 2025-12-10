import { memo, useState } from "react"
import { formatDistanceToNow } from "date-fns"
import { getPriorityLabel, getPriorityColor } from "../../../shared/utils/priority"

const TaskItem = memo(({ task, onSelect, onEdit, onDelete, onStatusChange, permissions }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false)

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

  // Format due date
  const formatDueDate = (date) => {
    if (!date) return "No due date"

    const dueDate = new Date(date)
    const today = new Date()

    // Check if due date is today
    if (dueDate.toDateString() === today.toDateString()) {
      return "Due today"
    }

    // Check if due date is in the past
    if (dueDate < today) {
      return `Overdue by ${formatDistanceToNow(dueDate)}`
    }

    return `Due in ${formatDistanceToNow(dueDate)}`
  }

  // Status options
  const statusOptions = ["To Do", "In Progress", "Completed", "Blocked"]

  return (
    <div className="border rounded-lg hover:border-blue-300 transition-colors">
      <div className="p-4">
        <div className="flex justify-between items-start">
          <div className="flex-1 cursor-pointer" onClick={onSelect}>
            <h3 className="font-medium text-lg">{task.title}</h3>
            <p className="text-sm text-gray-500 line-clamp-2">{task.description}</p>

            <div className="flex flex-wrap gap-2 mt-3">
              <span className="px-2 py-1 text-xs rounded-full" style={getStatusColor(task.status)}>{task.status}</span>
              <span className={`px-2 py-1 text-xs rounded-full ${getPriorityColor(task.priority)}`}>
                {getPriorityLabel(task.priority)}
              </span>
              {task.story_points && (
                <span className="px-2 py-1 text-xs rounded-full bg-indigo-100 text-indigo-800">
                  {task.story_points} SP
                </span>
              )}
              <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-800">
                {formatDueDate(task.due_date)}
              </span>
            </div>

            <div className="flex flex-wrap gap-4 mt-3 text-sm text-gray-500">
              {task.assigned_to_name && (
                <span className="flex items-center">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4 mr-1"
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
                  {task.assigned_to_name}
                </span>
              )}

              {task.project_name && (
                <span className="flex items-center">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4 mr-1"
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
                  {task.project_name}
                </span>
              )}

              {task.estimated_hours && (
                <span className="flex items-center">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4 mr-1"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  {task.estimated_hours} hours
                </span>
              )}
            </div>
          </div>

          <div className="flex space-x-2">
            {permissions.canChangeStatus && (
              <div className="relative">
                <button
                  onClick={() => setIsStatusMenuOpen(!isStatusMenuOpen)}
                  className="px-3 py-1 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Change Status
                </button>

                {isStatusMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg z-10 border">
                    {statusOptions.map((status) => (
                      <button
                        key={status}
                        className={`block w-full text-left px-4 py-2 text-sm hover:bg-gray-100 ${
                          task.status === status ? "bg-blue-50" : ""
                        }`}
                        onClick={() => {
                          onStatusChange(status)
                          setIsStatusMenuOpen(false)
                        }}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {(onEdit || onDelete) && (
              <div className="relative">
                <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="p-1 rounded-full hover:bg-gray-100">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-5 w-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"
                    />
                  </svg>
                </button>

                {isMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg z-10 border">
                    {onEdit && (
                      <button
                        className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                        onClick={() => {
                          onEdit()
                          setIsMenuOpen(false)
                        }}
                      >
                        Edit Task
                      </button>
                    )}
                    {onDelete && (
                      <button
                        className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-gray-100"
                        onClick={() => {
                          onDelete()
                          setIsMenuOpen(false)
                        }}
                      >
                        Delete Task
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
})

TaskItem.displayName = "TaskItem"

export default TaskItem
