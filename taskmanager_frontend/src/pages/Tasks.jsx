import React, { useState, useEffect } from 'react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Search, MoreVertical } from 'lucide-react';
import { taskService } from '../services/api';

const KanbanBoard = ({ tasks, onEdit, onDragEnd }) => {
  const columns = [
    { id: 'To Do', title: 'To Do', tasks: tasks.filter((task) => task.status === 'To Do') },
    { id: 'In Progress', title: 'In Progress', tasks: tasks.filter((task) => task.status === 'In Progress') },
    { id: 'Completed', title: 'Completed', tasks: tasks.filter((task) => task.status === 'Completed') },
  ];

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {columns.map((column) => (
          <Droppable droppableId={column.id} key={column.id}>
            {(provided) => (
              <div
                className="bg-white dark:bg-neutral-800 rounded-lg shadow-sm w-80 flex-shrink-0 border border-gray-200 dark:border-neutral-700"
                {...provided.droppableProps}
                ref={provided.innerRef}
              >
                <div className="p-4 border-b dark:border-neutral-700">
                  <h3 className="text-sm font-medium text-gray-700 dark:text-white">{column.title}</h3>
                  <span className="text-xs text-gray-500 dark:text-neutral-400">{column.tasks.length} tasks</span>
                </div>
                <div className="p-4 space-y-2">
                  {column.tasks.map((task, index) => (
                    <Draggable key={task.id} draggableId={task.id.toString()} index={index}>
                      {(provided) => (
                        <div
                          className="bg-gray-50 dark:bg-neutral-700 p-3 rounded-lg border border-gray-200 dark:border-neutral-600 hover:bg-gray-100 dark:hover:bg-neutral-600"
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="text-sm font-medium text-gray-800 dark:text-white">{task.title}</h4>
                              <p className="text-xs text-gray-500 dark:text-neutral-400">
                                {task.assigned_to?.username || 'Unassigned'}
                              </p>
                            </div>
                            <button onClick={() => onEdit(task)} className="p-1 hover:bg-gray-200 dark:hover:bg-neutral-500 rounded">
                              <MoreVertical className="h-4 w-4 text-gray-500 dark:text-neutral-300" />
                            </button>
                          </div>
                          <div className="mt-2">
                            <span className="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300">
                              Due: {new Date(task.due_date).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              </div>
            )}
          </Droppable>
        ))}
      </div>
    </DragDropContext>
  );
};

const Tasks = () => {
  const [tasks, setTasks] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    taskService.getTasks({ search, status: filter === 'All' ? undefined : filter }).then((response) => {
      setTasks(response.data.results);
    }).catch((error) => {
      console.error('Error fetching tasks:', error);
    });
  }, [search, filter]);

  const handleDragEnd = async (result) => {
    const { source, destination } = result;
    if (!destination) return;

    const taskId = parseInt(result.draggableId);
    const newStatus = destination.droppableId;

    try {
      await taskService.changeTaskStatus(taskId, newStatus);
      setTasks((prevTasks) =>
        prevTasks.map((task) =>
          task.id === taskId ? { ...task, status: newStatus } : task
        )
      );
    } catch (error) {
      console.error('Error updating task status:', error);
    }
  };

  const handleEdit = (task) => {
    // Implement edit modal or redirect to task detail page
  };

  return (
    <div className="w-full p-6 dark:bg-neutral-900 bg-gray-100">
      <div className="bg-white dark:bg-neutral-800 rounded-lg p-4 mb-6 shadow-sm border border-gray-200 dark:border-neutral-700">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400 dark:text-neutral-400" />
            <input
              type="text"
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
            />
          </div>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="px-4 py-2 border rounded-lg text-sm dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
          >
            <option>All</option>
            <option>To Do</option>
            <option>In Progress</option>
            <option>Completed</option>
          </select>
        </div>
      </div>
      <KanbanBoard tasks={tasks} onEdit={handleEdit} onDragEnd={handleDragEnd} />
    </div>
  );
};

export default Tasks;