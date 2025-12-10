import { memo, useState } from "react"
import { formatDistanceToNow } from "date-fns"
import { getPriorityLabel, getPriorityColor } from "../../../shared/utils/priority"

const KanbanCard = memo(({ task, provided, isDragging, onSelect, onEdit, onDelete, permissions }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  // Format due date
  const formatDueDate = (date) => {
    if (!date) return null

    const dueDate = new Date(date)
    const today = new Date()

    // Check if due date is today
    if (dueDate.toDateString() === today.toDateString()) {
      return { text: "Due today", color: "text-orange-500" }
    }

    // Check if due date is in the past
    if (dueDate < today) {
      return { text: `Overdue by ${formatDistanceToNow(dueDate)}`, color: "text-red-500" }
    }

    return { text: `Due in ${formatDistanceToNow(dueDate)}`, color: "text-gray-500" }
  }

  const dueInfo = task.due_date ? formatDueDate(task.due_date) : null

  return (
    <div
      ref={provided.innerRef}
      {...provided.draggableProps}
      {...provided.dragHandleProps}
      className={`bg-white rounded-lg shadow p-3 ${
        isDragging ? "shadow-lg ring-2 ring-blue-300" : ""
      } hover:shadow-md transition-shadow`}
    >
      <div className="flex justify-between items-start">
        <h4 className="font-medium text-gray-800 cursor-pointer" onClick={onSelect}>
          {task.title}
        </h4>
        {(onEdit || onDelete) && (
          <div className="relative">
            <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="p-1 rounded-full hover:bg-gray-100">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4 text-gray-500"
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
              <div className="absolute right-0 mt-1 w-36 bg-white rounded-md shadow-lg z-10 border">
                {onEdit && (
                  <button
                    className="block w-full text-left px-4 py-2 text-sm hover:bg-gray-100"
                    onClick={(e) => {
                      e.stopPropagation()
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
                    onClick={(e) => {
                      e.stopPropagation()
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

      {task.description && (
        <p className="text-sm text-gray-600 mt-1 line-clamp-2" onClick={onSelect}>
          {task.description}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <span className={`px-2 py-0.5 text-xs rounded-full ${getPriorityColor(task.priority)}`}>
          {getPriorityLabel(task.priority)}
        </span>
        {task.story_points && (
          <span className="px-2 py-0.5 text-xs rounded-full bg-indigo-100 text-indigo-800">
            {task.story_points} SP
          </span>
        )}
        {task.assigned_to_name && (
          <span className="px-2 py-0.5 text-xs rounded-full bg-blue-100 text-blue-800 flex items-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-3 w-3 mr-1"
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
      </div>

      {dueInfo && <p className={`text-xs mt-2 ${dueInfo.color}`}>{dueInfo.text}</p>}
    </div>
  )
})

KanbanCard.displayName = "KanbanCard"

export default KanbanCard
