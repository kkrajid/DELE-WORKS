const EpicCard = ({ epic, onClick, onEdit, onDelete }) => {
  return (
    <div
      className="border rounded-lg p-4 cursor-pointer hover:shadow-lg transition-shadow"
      style={{ borderLeft: `4px solid ${epic.color}` }}
      onClick={() => onClick && onClick(epic)}
    >
      <div className="flex justify-between items-start mb-2">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{epic.title}</h3>
        <span
          className={`px-2 py-1 text-xs rounded-full ${
            epic.status === 'Completed'
              ? 'bg-green-100 text-green-800'
              : epic.status === 'In Progress'
              ? 'bg-blue-100 text-blue-800'
              : epic.status === 'Cancelled'
              ? 'bg-red-100 text-red-800'
              : 'bg-gray-100 text-gray-800'
          }`}
        >
          {epic.status}
        </span>
      </div>

      {epic.description && (
        <p className="text-sm text-gray-600 dark:text-gray-300 mb-3 line-clamp-2">
          {epic.description}
        </p>
      )}

      {/* Progress Bar */}
      <div className="mb-3">
        <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400 mb-1">
          <span>Progress</span>
          <span>{epic.progress}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2 dark:bg-gray-700">
          <div
            className="h-2 rounded-full transition-all"
            style={{
              width: `${epic.progress}%`,
              backgroundColor: epic.color,
            }}
          ></div>
        </div>
      </div>

      {/* Task Count */}
      <div className="flex justify-between items-center text-sm">
        <span className="text-gray-600 dark:text-gray-400">
          {epic.completed_tasks}/{epic.tasks_count} tasks completed
        </span>
        
        {(onEdit || onDelete) && (
          <div className="flex space-x-2" onClick={(e) => e.stopPropagation()}>
            {onEdit && (
              <button
                onClick={() => onEdit(epic)}
                className="text-blue-600 hover:text-blue-800 dark:text-blue-400"
              >
                Edit
              </button>
            )}
            {onDelete && (
              <button
                onClick={() => onDelete(epic)}
                className="text-red-600 hover:text-red-800 dark:text-red-400"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>

      {/* Dates */}
      {(epic.start_date || epic.end_date) && (
        <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          {epic.start_date && <span>Start: {new Date(epic.start_date).toLocaleDateString()}</span>}
          {epic.start_date && epic.end_date && <span className="mx-2">•</span>}
          {epic.end_date && <span>End: {new Date(epic.end_date).toLocaleDateString()}</span>}
        </div>
      )}
    </div>
  )
}

export default EpicCard

