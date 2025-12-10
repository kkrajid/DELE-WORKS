const SprintCard = ({ sprint, onStart, onComplete, onEdit, onDelete, onClick }) => {
  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800'
      case 'completed':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-blue-100 text-blue-800'
    }
  }

  return (
    <div
      className="border rounded-lg p-4 hover:shadow-lg transition-shadow cursor-pointer"
      onClick={() => onClick && onClick(sprint)}
    >
      <div className="flex justify-between items-start mb-3">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{sprint.name}</h3>
          <span className={`inline-block px-2 py-1 text-xs rounded-full mt-1 ${getStatusColor(sprint.status)}`}>
            {sprint.status}
          </span>
        </div>
      </div>

      {sprint.goal && (
        <p className="text-sm text-gray-600 dark:text-gray-300 mb-3 line-clamp-2">{sprint.goal}</p>
      )}

      {/* Velocity & Points */}
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div className="bg-blue-50 dark:bg-blue-900/20 rounded p-2">
          <p className="text-xs text-gray-600 dark:text-gray-400">Velocity</p>
          <p className="text-lg font-bold text-blue-600 dark:text-blue-400">{sprint.velocity}</p>
        </div>
        <div className="bg-purple-50 dark:bg-purple-900/20 rounded p-2">
          <p className="text-xs text-gray-600 dark:text-gray-400">Points</p>
          <p className="text-lg font-bold text-purple-600 dark:text-purple-400">
            {sprint.completed_points}/{sprint.total_points}
          </p>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mb-3">
        <div className="flex justify-between text-xs text-gray-600 dark:text-gray-400 mb-1">
          <span>Progress</span>
          <span>{sprint.total_points > 0 ? Math.round((sprint.completed_points / sprint.total_points) * 100) : 0}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2 dark:bg-gray-700">
          <div
            className="bg-blue-600 h-2 rounded-full transition-all"
            style={{
              width: `${sprint.total_points > 0 ? (sprint.completed_points / sprint.total_points) * 100 : 0}%`,
            }}
          ></div>
        </div>
      </div>

      {/* Dates */}
      <div className="text-xs text-gray-500 dark:text-gray-400 mb-3">
        {new Date(sprint.start_date).toLocaleDateString()} - {new Date(sprint.end_date).toLocaleDateString()}
      </div>

      {/* Tasks Count */}
      <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">{sprint.tasks_count} tasks</p>

      {/* Actions */}
      <div className="flex space-x-2" onClick={(e) => e.stopPropagation()}>
        {sprint.status === 'planned' && onStart && (
          <button
            onClick={() => onStart(sprint)}
            className="flex-1 px-3 py-1 bg-green-600 text-white text-sm rounded hover:bg-green-700"
          >
            Start Sprint
          </button>
        )}
        {sprint.status === 'active' && onComplete && (
          <button
            onClick={() => onComplete(sprint)}
            className="flex-1 px-3 py-1 bg-gray-600 text-white text-sm rounded hover:bg-gray-700"
          >
            Complete Sprint
          </button>
        )}
        {onEdit && (
          <button
            onClick={() => onEdit(sprint)}
            className="px-3 py-1 text-blue-600 hover:text-blue-800 dark:text-blue-400 text-sm"
          >
            Edit
          </button>
        )}
        {onDelete && (
          <button
            onClick={() => onDelete(sprint)}
            className="px-3 py-1 text-red-600 hover:text-red-800 dark:text-red-400 text-sm"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  )
}

export default SprintCard





