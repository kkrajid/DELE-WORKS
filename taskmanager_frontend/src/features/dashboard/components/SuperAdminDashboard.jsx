import React from 'react';
import { BarChart, Briefcase, List, Users } from 'lucide-react';
import DashboardCard from './DashboardCard';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

const SuperAdminDashboard = ({ data }) => {
  const chartData = {
    labels: ['Users', 'Projects', 'Tasks'],
    datasets: [
      {
        label: 'System Statistics',
        data: [
          data?.stats?.users || 0,
          data?.stats?.projects || 0,
          data?.stats?.tasks || 0,
        ],
        backgroundColor: ['#3b82f6', '#10b981', '#8b5cf6'],
      },
    ],
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-800">SuperAdmin Dashboard</h1>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <DashboardCard
          icon={<Users />}
          title="Total Users"
          value={data?.stats?.users}
          className="bg-blue-500"
        />
        <DashboardCard
          icon={<Briefcase />}
          title="Total Projects"
          value={data?.stats?.projects}
          className="bg-green-500"
        />
        <DashboardCard
          icon={<List />}
          title="Total Tasks"
          value={data?.stats?.tasks}
          className="bg-purple-500"
        />
      </div>

      {/* Recent Projects */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-xl font-semibold mb-4">Recent Projects</h2>
        {data?.recent_projects?.length > 0 ? (
          <ul className="space-y-4">
            {data.recent_projects.map((project) => (
              <li
                key={project.id}
                className="flex justify-between items-center p-4 border rounded-md"
              >
                <div>
                  <h3 className="font-semibold">{project.name}</h3>
                  <p className="text-gray-600">{project.description}</p>
                </div>
                <span className="text-sm text-gray-500">
                  Created: {new Date(project.created_at).toLocaleDateString()}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-gray-500">No recent projects available.</p>
        )}
      </div>

      {/* System Statistics Chart */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-xl font-semibold mb-4">System Statistics</h2>
        <Bar data={chartData} options={{ responsive: true }} />
      </div>
    </div>
  );
};

export default SuperAdminDashboard;