import React from 'react';
import { PieChart, Briefcase, List } from 'lucide-react';

import { Pie } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';

ChartJS.register(ArcElement, Tooltip, Legend);

const AdminDashboard = ({ data }) => {
  const pieChartData = {
    labels: ['Completed', 'In Progress', 'Not Started'],
    datasets: [
      {
        data: [
          data?.task_status?.completed || 0,
          data?.task_status?.in_progress || 0,
          data?.task_status?.not_started || 0,
        ],
        backgroundColor: ['#10b981', '#3b82f6', '#ef4444'],
      },
    ],
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-800">Admin Dashboard</h1>

      {/* Projects Overview */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-xl font-semibold mb-4">Projects Overview</h2>
        {data?.my_projects?.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.my_projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        ) : (
          <p className="text-gray-500">No projects available.</p>
        )}
      </div>

      {/* Task Status Distribution */}
      <div className="bg-white p-6 rounded-lg shadow-md">
        <h2 className="text-xl font-semibold mb-4">Task Status Distribution</h2>
        <div className="max-w-xs mx-auto">
          <Pie data={pieChartData} options={{ responsive: true }} />
        </div>
      </div>
    </div>
  );
};

const ProjectCard = ({ project }) => (
  <div className="p-4 border rounded-md shadow-sm">
    <h3 className="font-semibold text-lg">{project.name}</h3>
    <p className="text-gray-600">{project.description}</p>
    <div className="mt-2">
      <p className="text-sm text-gray-500">
        {project.task_status?.completed || 0} / {project.task_status?.total || 0}{' '}
        tasks completed
      </p>
      <div className="w-full bg-gray-200 rounded-full h-2.5 mt-1">
        <div
          className="bg-green-500 h-2.5 rounded-full"
          style={{ width: `${project.progress || 0}%` }}
        ></div>
      </div>
    </div>
  </div>
);

export default AdminDashboard;