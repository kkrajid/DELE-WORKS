import React from 'react';

const DashboardCard = ({ icon, title, value, unit, className }) => (
  <div
    className={`p-6 rounded-lg shadow-md text-white flex items-center space-x-4 ${className}`}
  >
    <div className="text-3xl">{icon}</div>
    <div>
      <h3 className="text-sm font-semibold uppercase">{title}</h3>
      <p className="text-2xl font-bold">
        {value || 0} {unit && <span className="text-sm">{unit}</span>}
      </p>
    </div>
  </div>
);

export default DashboardCard;