import { Layout, Users, Briefcase, List, BarChart, Lock, Target, Calendar } from 'lucide-react';
import React from 'react';

// Navigation links for sidebar
export const DASHBOARD_SIDEBAR_LINKS = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    path: '/',
    icon: () => React.createElement(Layout),
  },
  {
    key: 'users',
    label: 'Users',
    path: '/users',
    icon: () => React.createElement(Users),
  },
  {
    key: 'projects',
    label: 'Projects',
    path: '/projects',
    icon: () => React.createElement(Briefcase),
  },
  {
    key: 'tasks',
    label: 'Tasks',
    path: '/tasks',
    icon: () => React.createElement(List),
  },
  {
    key: 'epics',
    label: 'Epics',
    path: '/epics',
    icon: () => React.createElement(Target),
  },
  {
    key: 'sprints',
    label: 'Sprints',
    path: '/sprints',
    icon: () => React.createElement(Calendar),
  },
  {
    key: 'task-reports',
    label: 'Task Reports',
    path: '/task-reports',
    icon: () => React.createElement(BarChart),
  },
  {
    key: 'login-attempts',
    label: 'Login Attempts',
    path: '/login-attempts',
    icon: () => React.createElement(Lock),
  },
];

// Route paths
export const ROUTES = {
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/',
  PROJECTS: '/projects',
  TASKS: '/tasks',
  EPICS: '/epics',
  SPRINTS: '/sprints',
  USERS: '/users',
  LOGIN_ATTEMPTS: '/login-attempts',
  TASK_REPORTS: '/task-reports',
  UNAUTHORIZED: '/unauthorized',
  NOT_FOUND: '*',
};

// User roles
export const ROLES = {
  SUPER_ADMIN: 'SuperAdmin',
  ADMIN: 'Admin',
  USER: 'User',
};
