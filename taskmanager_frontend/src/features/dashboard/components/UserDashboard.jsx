import React from 'react';
import { Clock, AlertTriangle, List } from 'lucide-react';
import DashboardCard from './DashboardCard';

const UserDashboard = ({ data }) => {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-800">My Dashboard</h1>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <DashboardCard
          icon={<Clock />}
          title="Total Hours"
          value={data?.worked_hours}
          unit="hours"
          className="bg-orange-500"
        />
        <DashboardCard
          icon={<List />}
          title="Active Tasks"
          value={data?.my_tasks?.active}
          className="bg-green-500"
        />
        <DashboardCard
          icon={<AlertTriangle />}
          title="Overdue Tasks"
          value={data?.my_tasks?.overdue}
          className="bg-red-500"
        />
      </div>

      {/* Due Soon Tasks */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-xl font-semibold mb-4">Due Soon</h2>
        {data?.my_tasks?.due_soon?.length > 0 ? (
          <ul className="space-y-4">
            {data.my_tasks.due_soon.map((task) => (
              <TaskItem key={task.id} task={task} />
            ))}
          </ul>
        ) : (
          <p className="text-gray-500">No tasks due soon.</p>
        )}
      </div>

      {/* Recent Activity */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-xl font-semibold mb-4">Recent Activity</h2>
        {data?.recent_activity?.length > 0 ? (
          <ul className="space-y-4">
            {data.recent_activity.map((activity) => (
              <li key={activity.id} className="flex items-center space-x-2">
                <span className="text-gray-500 text-sm">
                  {new Date(activity.timestamp).toLocaleString()}
                </span>
                <span>{activity.description}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-gray-500">No recent activity.</p>
        )}
      </div>
    </div>
  );
};

const TaskItem = ({ task }) => (
  <li className="p-4 border rounded-md">
    <h3 className="font-semibold">{task.title}</h3>
    <p className="text-gray-600">{task.project_name}</p>
    <p className="text-sm text-gray-500">
      Due: {new Date(task.due_date).toLocaleDateString()}
    </p>
  </li>
);

export default UserDashboard;