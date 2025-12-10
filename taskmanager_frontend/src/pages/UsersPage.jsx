import React, { useState, useEffect } from 'react';
import { Users, Search, Plus, Edit2, Trash2, UserCheck, UserX, Shield } from 'lucide-react';
import { userService } from '../services/api';
import Modal from './Modal'; // Assuming a reusable Modal component
import { ConfirmDialog } from '../shared/components';
import { toast } from 'react-toastify'; // For notifications

const UsersPage = () => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ role: '', is_active: '' });
  const [pagination, setPagination] = useState({ page: 1, page_size: 10, count: 0 });
  const [modal, setModal] = useState({ isOpen: false, type: '', user: null });
  const [newUser, setNewUser] = useState({ username: '', email: '', password: '', role: 'User' });
  const [confirmDialog, setConfirmDialog] = useState({ isOpen: false, title: '', message: '', onConfirm: null, type: 'danger' });

  // Fetch users based on search, filters, and pagination
  useEffect(() => {
    const fetchUsers = async () => {
      setLoading(true);
      try {
        const params = {
          search: search || undefined,
          role: filters.role || undefined,
          is_active: filters.is_active || undefined,
          page: pagination.page,
          page_size: pagination.page_size,
        };
        const response = await userService.getUsers(params);
        setUsers(response.data);
        console.log('Users-----------:', response.data);
        setPagination((prev) => ({
          ...prev,
          count: response.data.count,
          next: response.data.next,
          previous: response.data.previous,
        }));
        setLoading(false);
      } catch (err) {
        setError('Failed to load users');
        setLoading(false);
        toast.error('Failed to load users');
      }
    };
    fetchUsers();
  }, [search, filters, pagination.page, pagination.page_size]);

  // Handle search input
  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  // Handle filter changes
  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  // Handle pagination
  const handlePageChange = (newPage) => {
    setPagination((prev) => ({ ...prev, page: newPage }));
  };

  // Open modal for create/edit user
  const openModal = (type, user = null) => {
    setModal({ isOpen: true, type, user });
    if (type === 'create') {
      setNewUser({ username: '', email: '', password: '', role: 'User' });
    } else if (type === 'edit' && user) {
      setNewUser({ username: user.username, email: user.email, role: user.role });
    }
  };

  // Close modal
  const closeModal = () => {
    setModal({ isOpen: false, type: '', user: null });
    setNewUser({ username: '', email: '', password: '', role: 'User' });
  };

  // Handle user creation
  const handleCreateUser = async () => {
    try {
      await userService.createUser({ ...newUser, password2: newUser.password });
      toast.success('User created successfully');
      closeModal();
      setPagination((prev) => ({ ...prev, page: 1 }));
    } catch (err) {
      toast.error(err.message || 'Failed to create user');
    }
  };

  // Handle user update
  const handleUpdateUser = async () => {
    try {
      await userService.updateUser(modal.user.id, newUser);
      toast.success('User updated successfully');
      closeModal();
    } catch (err) {
      toast.error(err.message || 'Failed to update user');
    }
  };

  // Handle user deletion
  const handleDeleteUser = async (id, username) => {
    setConfirmDialog({
      isOpen: true,
      title: 'Delete User',
      message: `Are you sure you want to delete user "${username}"? This action cannot be undone.`,
      type: 'danger',
      onConfirm: async () => {
        try {
          await userService.deleteUser(id);
          toast.success('User deleted successfully');
          setPagination((prev) => ({ ...prev, page: 1 }));
          setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'danger' });
        } catch (err) {
          toast.error(err.message || 'Failed to delete user');
          setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'danger' });
        }
      }
    });
  };

  // Handle user activation/deactivation
  const handleToggleActive = async (id, isActive, username) => {
    const action = isActive ? 'deactivate' : 'activate';
    setConfirmDialog({
      isOpen: true,
      title: `${action.charAt(0).toUpperCase() + action.slice(1)} User`,
      message: `Are you sure you want to ${action} user "${username}"?`,
      type: isActive ? 'warning' : 'info',
      onConfirm: async () => {
        try {
          if (isActive) {
            await userService.deactivateUser(id);
            toast.success('User deactivated');
          } else {
            await userService.activateUser(id);
            toast.success('User activated');
          }
          setPagination((prev) => ({ ...prev, page: 1 }));
          setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'danger' });
        } catch (err) {
          toast.error(err.message || 'Failed to update user status');
          setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'danger' });
        }
      }
    });
  };

  // Handle role change
  const handleChangeRole = async (id, role, username, currentRole) => {
    if (role === currentRole) return;
    
    setConfirmDialog({
      isOpen: true,
      title: 'Change User Role',
      message: `Are you sure you want to change "${username}" role from ${currentRole} to ${role}?`,
      type: 'warning',
      onConfirm: async () => {
        try {
          await userService.changeUserRole(id, role);
          toast.success('User role updated');
          setPagination((prev) => ({ ...prev, page: 1 }));
          setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'danger' });
        } catch (err) {
          toast.error(err.message || 'Failed to update user role');
          setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'danger' });
        }
      }
    });
  };

  if (loading) {
    return <div className="flex justify-center items-center h-full">Loading...</div>;
  }

  if (error) {
    return <div className="text-red-500 text-center">{error}</div>;
  }

  return (
    <div className="space-y-6 p-6">
      <h1 className="text-2xl font-bold text-neutral-800 dark:text-white">User Management</h1>

      {/* Search and Filters */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-5 w-5 text-neutral-500" />
          <input
            type="text"
            value={search}
            onChange={handleSearch}
            placeholder="Search users..."
            className="pl-10 pr-4 py-2 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-white"
          />
        </div>
        <select
          name="role"
          value={filters.role}
          onChange={handleFilterChange}
          className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-white"
        >
          <option value="">All Roles</option>
          <option value="SuperAdmin">SuperAdmin</option>
          <option value="Admin">Admin</option>
          <option value="User">User</option>
        </select>
        <select
          name="is_active"
          value={filters.is_active}
          onChange={handleFilterChange}
          className="px-4 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-white"
        >
          <option value="">All Statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </select>
        <button
          onClick={() => openModal('create')}
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
        >
          <Plus className="h-5 w-5" /> Add User
        </button>
      </div>

      {/* Users Table */}
      <div className="bg-white dark:bg-neutral-800 rounded-lg shadow overflow-x-auto">
        <table className="min-w-full divide-y divide-neutral-200 dark:divide-neutral-700">
          <thead className="bg-neutral-50 dark:bg-neutral-900">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">Username</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">Email</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">Role</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-neutral-800 divide-y divide-neutral-200 dark:divide-neutral-700">
            {users?.map((user) => (
              <tr key={user?.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-800 dark:text-white">{user?.username}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-800 dark:text-white">{user?.email}</td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-800 dark:text-white">
                  <select
                    value={user?.role}
                    onChange={(e) => handleChangeRole(user.id, e.target.value, user.username, user.role)}
                    className="px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-white"
                  >
                    <option value="SuperAdmin">SuperAdmin</option>
                    <option value="Admin">Admin</option>
                    <option value="User">User</option>
                  </select>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-neutral-800 dark:text-white">
                  {user?.is_active ? (
                    <span className="text-green-500">Active</span>
                  ) : (
                    <span className="text-red-500">Inactive</span>
                  )}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                  <div className="flex gap-2">
                    <button
                      onClick={() => openModal('edit', user)}
                      className="text-blue-500 hover:text-blue-700"
                      title="Edit User"
                    >
                      <Edit2 className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleDeleteUser(user?.id, user?.username)}
                      className="text-red-500 hover:text-red-700"
                      title="Delete User"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                    <button
                      onClick={() => handleToggleActive(user.id, user?.is_active, user?.username)}
                      className={user.is_active ? 'text-yellow-500 hover:text-yellow-700' : 'text-green-500 hover:text-green-700'}
                      title={user.is_active ? 'Deactivate User' : 'Activate User'}
                    >
                      {user.is_active ? <UserX className="h-5 w-5" /> : <UserCheck className="h-5 w-5" />}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex justify-between items-center">
        <p className="text-sm text-neutral-600 dark:text-neutral-400">
          Showing {(pagination.page - 1) * pagination.page_size + 1} to{' '}
          {Math.min(pagination.page * pagination.page_size, pagination.count)} of {pagination.count} users
        </p>
        <div className="flex gap-2">
          <button
            onClick={() => handlePageChange(pagination.page - 1)}
            disabled={!pagination.previous}
            className="px-4 py-2 bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-white rounded-lg disabled:opacity-50"
          >
            Previous
          </button>
          <button
            onClick={() => handlePageChange(pagination.page + 1)}
            disabled={!pagination.next}
            className="px-4 py-2 bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-white rounded-lg disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>

      {/* Modal for Create/Edit User */}
      <Modal isOpen={modal.isOpen} onClose={closeModal} title={modal.type === 'create' ? 'Create User' : 'Edit User'}>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-neutral-800 dark:text-white">Username</label>
            <input
              type="text"
              value={newUser.username}
              onChange={(e) => setNewUser((prev) => ({ ...prev, username: e.target.value }))}
              className="mt-1 px-4 py-2 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-800 dark:text-white">Email</label>
            <input
              type="email"
              value={newUser.email}
              onChange={(e) => setNewUser((prev) => ({ ...prev, email: e.target.value }))}
              className="mt-1 px-4 py-2 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-white"
            />
          </div>
          {modal.type === 'create' && (
            <div>
              <label className="block text-sm font-medium text-neutral-800 dark:text-white">Password</label>
              <input
                type="password"
                value={newUser.password}
                onChange={(e) => setNewUser((prev) => ({ ...prev, password: e.target.value }))}
                className="mt-1 px-4 py-2 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-white"
              />
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-neutral-800 dark:text-white">Role</label>
            <select
              value={newUser.role}
              onChange={(e) => setNewUser((prev) => ({ ...prev, role: e.target.value }))}
              className="mt-1 px-4 py-2 w-full rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-white"
            >
              <option value="SuperAdmin">SuperAdmin</option>
              <option value="Admin">Admin</option>
              <option value="User">User</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={closeModal}
              className="px-4 py-2 bg-neutral-200 dark:bg-neutral-700 text-neutral-800 dark:text-white rounded-lg"
            >
              Cancel
            </button>
            <button
              onClick={modal.type === 'create' ? handleCreateUser : handleUpdateUser}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
            >
              {modal.type === 'create' ? 'Create' : 'Update'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Confirm Dialog */}
      <ConfirmDialog
        isOpen={confirmDialog.isOpen}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onConfirm={confirmDialog.onConfirm || (() => {})}
        onCancel={() => setConfirmDialog({ isOpen: false, title: '', message: '', onConfirm: null, type: 'danger' })}
        type={confirmDialog.type}
      />
    </div>
  );
};

export default UsersPage;