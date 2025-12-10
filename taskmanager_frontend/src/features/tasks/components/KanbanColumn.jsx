import { memo } from "react"
import { Draggable } from '@hello-pangea/dnd';
import KanbanCard from "./KanbanCard"

const KanbanColumn = memo(
  ({ status, tasks, provided, isDraggingOver, onSelectTask, onEditTask, onDeleteTask, permissions }) => {
    // Get status color
    const getStatusColor = (status) => {
      switch (status) {
        case "To Do":
        case "Pending":
          return { backgroundColor: '#FFF8E1', borderColor: '#FFB74D' } // Orange-ish
        case "In Progress":
          return { backgroundColor: '#FFF8E1', borderColor: '#FFD166' } // Mustard/yellow
        case "Completed":
          return { backgroundColor: '#D5F4E6', borderColor: '#089949' } // Green for success
        case "Blocked":
        case "Paused":
          return { backgroundColor: '#F4E6FF', borderColor: '#9B59B6' } // Purple for paused
        case "Overdue":
          return { backgroundColor: '#FFE5E5', borderColor: '#E74C3C' } // Red for overdue
        default:
          return { backgroundColor: '#FAFAFA', borderColor: '#E0E0E0' } // Gray
      }
    }

    // Get status icon
    const getStatusIcon = (status) => {
      switch (status) {
        case "To Do":
          return (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 text-blue-500"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-11a1 1 0 10-2 0v2H7a1 1 0 100 2h2v2a1 1 0 102 0v-2h2a1 1 0 100-2h-2V7z"
                clipRule="evenodd"
              />
            </svg>
          )
        case "In Progress":
          return (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 text-yellow-500"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                clipRule="evenodd"
              />
            </svg>
          )
        case "Completed":
          return (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 text-green-500"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
          )
        case "Blocked":
          return (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-5 w-5 text-red-500"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M13.477 14.89A6 6 0 015.11 6.524l8.367 8.368zm1.414-1.414L6.524 5.11a6 6 0 018.367 8.367zM18 10a8 8 0 11-16 0 8 8 0 0116 0z"
                clipRule="evenodd"
              />
            </svg>
          )
        default:
          return null
      }
    }

    const statusColors = getStatusColor(status)
    return (
      <div
        className="flex flex-col h-full rounded-lg border-2 transition-colors"
        style={{
          backgroundColor: statusColors.backgroundColor,
          borderColor: statusColors.borderColor,
          borderStyle: isDraggingOver ? "dashed" : "solid",
        }}
        ref={provided.innerRef}
        {...provided.droppableProps}
      >
        <div className="p-3 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center">
            {getStatusIcon(status)}
            <h3 className="font-medium text-lg ml-2">{status}</h3>
          </div>
          <span className="bg-white text-gray-700 px-2 py-1 rounded-full text-sm font-medium">{tasks.length}</span>
        </div>

        <div className="flex-1 p-2 overflow-y-auto max-h-[calc(100vh-250px)]">
          {tasks.length === 0 ? (
            <div className="text-center py-8 text-gray-500 italic">No tasks</div>
          ) : (
            <div className="space-y-3">
              {tasks.map((task, index) => (
                <Draggable key={task.id} draggableId={task.id} index={index}>
                  {(provided, snapshot) => (
                    <KanbanCard
                      task={task}
                      provided={provided}
                      isDragging={snapshot.isDragging}
                      onSelect={() => onSelectTask(task)}
                      onEdit={onEditTask ? () => onEditTask(task) : null}
                      onDelete={onDeleteTask ? () => onDeleteTask(task.id) : null}
                      permissions={permissions}
                    />
                  )}
                </Draggable>
              ))}
            </div>
          )}
        </div>
        {provided.placeholder}
      </div>
    )
  },
)

KanbanColumn.displayName = "KanbanColumn"

export default KanbanColumn
