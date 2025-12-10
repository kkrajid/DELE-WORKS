"use client"

import { useState, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { 
  useReactTable, 
  getCoreRowModel, 
  getPaginationRowModel, 
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  createColumnHelper
} from "@tanstack/react-table"
import { Dialog, Transition } from "@headlessui/react"
import { Fragment } from "react"
import { debounce } from "lodash"
import Select from "react-select"
import { userService } from "../services/api"
import { getUserInfo } from "../shared/utils/auth"
import { toast } from "react-toastify"
import { 
  Users, Plus, Search, Filter, X, Edit2, Eye, Shield, ChevronLeft, ChevronRight, 
  AlertTriangle, Mail, User as UserIcon, Calendar, CheckCircle, XCircle, 
  RefreshCw, ArrowUpDown, ArrowUp, ArrowDown, Trash2, Lock, KeyRound, UserCircle
} from "lucide-react"

// Column Helper
const columnHelper = createColumnHelper()

// Custom React-Select Styles
const customSelectStyles = {
  control: (base, state) => ({
    ...base,
    minHeight: '42px',
    backgroundColor: '#FFFFFF',
    borderColor: state.isFocused ? '#E42527' : state.hasError ? '#E42527' : '#E5E7EB',
    borderRadius: '12px',
    boxShadow: state.isFocused ? '0 0 0 3px rgba(228, 37, 39, 0.1)' : 'none',
    '&:hover': {
      borderColor: state.isFocused ? '#E42527' : '#D1D5DB',
    },
    transition: 'all 0.2s',
  }),
  option: (base, state) => ({
    ...base,
    backgroundColor: state.isSelected 
      ? '#E42527' 
      : state.isFocused 
      ? '#FEF2F2' 
      : '#FFFFFF',
    color: state.isSelected 
      ? '#FFFFFF' 
      : '#1A1A1A',
    padding: '10px 16px',
    fontSize: '14px',
    cursor: 'pointer',
    '&:active': {
      backgroundColor: '#E42527',
      color: '#FFFFFF',
    },
  }),
  menu: (base) => ({
    ...base,
    borderRadius: '12px',
    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    border: '1px solid #E5E7EB',
    marginTop: '4px',
    zIndex: 9999,
  }),
  menuPortal: (base) => ({
    ...base,
    zIndex: 9999,
  }),
  menuList: (base) => ({
    ...base,
    padding: '4px',
  }),
  placeholder: (base) => ({
    ...base,
    color: '#9CA3AF',
    fontSize: '14px',
  }),
  singleValue: (base) => ({
    ...base,
    color: '#1A1A1A',
    fontSize: '14px',
  }),
  input: (base) => ({
    ...base,
    color: '#1A1A1A',
    fontSize: '14px',
  }),
  indicatorSeparator: () => ({
    display: 'none',
  }),
  dropdownIndicator: (base, state) => ({
    ...base,
    color: '#9CA3AF',
    padding: '8px',
    transition: 'transform 0.2s',
    transform: state.selectProps.menuIsOpen ? 'rotate(180deg)' : 'rotate(0deg)',
  }),
  clearIndicator: (base) => ({
    ...base,
    color: '#9CA3AF',
    padding: '8px',
    '&:hover': {
      color: '#E42527',
    },
  }),
}

// Filter Select Styles (smaller, for filter bar)
const filterSelectStyles = {
  ...customSelectStyles,
  control: (base, state) => ({
    ...customSelectStyles.control(base, state),
    minHeight: '40px',
    minWidth: '140px',
  }),
}

// Zoho-Style Widget Card Component
const WidgetCard = ({ title, children, className = "", headerAction, icon: Icon, style = {} }) => {
  const hasGradient = style.background && style.background.includes('gradient');
  const headerTextColor = hasGradient ? '#FFFFFF' : '#1A1A1A';
  const headerIconColor = hasGradient ? '#FFFFFF' : '#6B7280';
  const headerBorderColor = hasGradient ? 'rgba(255, 255, 255, 0.2)' : '#E5E7EB';
  
  return (
    <div 
      className={`rounded-xl border transition-all duration-200 ${className}`} 
    style={{ 
      backgroundColor: '#FFFFFF', 
      borderColor: '#E5E7EB',
        boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)',
        ...style 
      }}
      onMouseEnter={(e) => {
        if (!hasGradient) {
          e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.08), 0 2px 4px -1px rgba(0, 0, 0, 0.04)';
        }
      }}
      onMouseLeave={(e) => {
        if (!hasGradient) {
          e.currentTarget.style.boxShadow = '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)';
        }
      }}
    >
      <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: headerBorderColor }}>
      <div className="flex items-center gap-2.5">
          {Icon && <Icon className="h-4 w-4" style={{ color: headerIconColor }} />}
          <h3 className="text-sm font-semibold" style={{ color: headerTextColor, letterSpacing: '-0.01em' }}>{title}</h3>
      </div>
        {headerAction && headerAction}
    </div>
      <div className="p-5">{children}</div>
  </div>
)
}

// Confirmation Dialog Component - Modern Design
const ConfirmationDialog = ({ isOpen, onClose, onConfirm, title, message, confirmText = "Confirm", cancelText = "Cancel", type = "warning" }) => {
  const iconColor = type === "danger" ? "#E42527" : type === "warning" ? "#F59E0B" : "#3B82F6"
  const confirmButtonColor = type === "danger" ? "#E42527" : type === "warning" ? "#F59E0B" : "#3B82F6"
  const bgColor = type === "danger" ? "rgba(228, 37, 39, 0.08)" : type === "warning" ? "rgba(245, 158, 11, 0.08)" : "rgba(59, 130, 246, 0.08)"

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative" style={{ zIndex: 40 }} onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black bg-opacity-50 backdrop-blur-sm" style={{ zIndex: 40 }} />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto" style={{ zIndex: 40 }}>
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95 translate-y-4"
              enterTo="opacity-100 scale-100 translate-y-0"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100 translate-y-0"
              leaveTo="opacity-0 scale-95 translate-y-4"
            >
              <Dialog.Panel className="w-full max-w-lg transform overflow-hidden rounded-xl bg-white shadow-2xl transition-all" style={{ border: '1px solid #E5E7EB' }}>
                {/* Header with Icon */}
                <div className="px-6 pt-6 pb-4">
                  <div className="flex items-start gap-4">
                    <div 
                      className="flex-shrink-0 w-14 h-14 rounded-xl flex items-center justify-center shadow-sm"
                      style={{ backgroundColor: bgColor }}
                    >
                      <AlertTriangle className="w-7 h-7" style={{ color: iconColor }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <Dialog.Title as="h3" className="text-xl font-bold mb-2" style={{ color: '#111827', lineHeight: '1.4' }}>
                        {title}
                      </Dialog.Title>
                      <p className="text-sm leading-relaxed" style={{ color: '#6B7280' }}>
                        {message}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="px-6 py-4 bg-gray-50/50 flex justify-end gap-3 border-t" style={{ borderColor: '#E5E7EB' }}>
                  <button
                    type="button"
                    className="px-5 py-2.5 text-sm font-semibold rounded-lg transition-all duration-200 shadow-sm"
      style={{ 
                      backgroundColor: '#FFFFFF', 
                      color: '#374151', 
                      border: '1px solid #D1D5DB' 
      }}
      onClick={onClose}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#F9FAFB'
                      e.currentTarget.style.borderColor = '#9CA3AF'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = '#FFFFFF'
                      e.currentTarget.style.borderColor = '#D1D5DB'
                    }}
                  >
                    {cancelText}
                  </button>
                  <button
                    type="button"
                    className="px-5 py-2.5 text-sm font-semibold rounded-lg transition-all duration-200 text-white shadow-sm"
                    style={{ backgroundColor: confirmButtonColor }}
                    onClick={() => {
                      onConfirm()
                      onClose()
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.opacity = '0.9'
                      e.currentTarget.style.transform = 'translateY(-1px)'
                      e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.opacity = '1'
                      e.currentTarget.style.transform = 'translateY(0)'
                      e.currentTarget.style.boxShadow = 'none'
                    }}
                  >
                    {confirmText}
                  </button>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}

// Modal Component - Enhanced Modern Design
const Modal = ({ isOpen, onClose, title, children, maxWidth = "md" }) => {
  const maxWidthClass = maxWidth === "lg" ? "max-w-4xl" : maxWidth === "xl" ? "max-w-5xl" : "max-w-2xl"

  return (
    <Transition appear show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative" style={{ zIndex: 50 }} onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" style={{ zIndex: 50 }} />
        </Transition.Child>

        <div className="fixed inset-0 overflow-y-auto" style={{ zIndex: 50 }}>
          <div className="flex min-h-full items-center justify-center p-4">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95 translate-y-4"
              enterTo="opacity-100 scale-100 translate-y-0"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100 translate-y-0"
              leaveTo="opacity-0 scale-95 translate-y-4"
            >
              <Dialog.Panel 
                className={`w-full ${maxWidthClass} transform overflow-hidden rounded-2xl bg-white shadow-2xl transition-all`} 
                style={{ 
                  border: '1px solid #E5E7EB',
                  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
                }}
              >
                {/* Enhanced Header */}
                <div 
                  className="flex items-center justify-between px-6 py-5 border-b" 
                  style={{ 
                    borderColor: '#E5E7EB',
                    background: 'linear-gradient(135deg, #F9FAFB 0%, #FFFFFF 100%)'
                  }}
                >
                  <Dialog.Title 
                    as="h2" 
                    className="text-xl font-bold flex items-center gap-2" 
                    style={{ color: '#111827', letterSpacing: '-0.01em' }}
                  >
                    <div className="w-1 h-6 rounded-full" style={{ backgroundColor: '#E42527' }}></div>
                    {title}
                  </Dialog.Title>
                  <button
                    onClick={onClose}
                    className="p-2 rounded-xl transition-all duration-200"
                    style={{ color: '#6B7280' }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#FEF2F2'
                      e.currentTarget.style.color = '#E42527'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'transparent'
                      e.currentTarget.style.color = '#6B7280'
                    }}
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                {/* Content with enhanced spacing and scroll */}
                <div 
                  className="px-6 py-6" 
                  style={{ 
                    maxHeight: 'calc(90vh - 140px)', 
                    overflowY: 'auto',
                    scrollbarWidth: 'thin',
                    scrollbarColor: '#E5E7EB #F9FAFB'
                  }}
                >
                  {children}
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition>
  )
}

const UserManagementPage = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const user = useMemo(() => getUserInfo(), [])
  const canManageUsers = useMemo(() => user?.role === "SuperAdmin", [user?.role])

  const [filters, setFilters] = useState({ search: "", is_active: "", role: "" })
  const [page, setPage] = useState(1)
  const pageSize = 10
  const [selectedUser, setSelectedUser] = useState(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [isEditModalOpen, setIsEditModalOpen] = useState(false)
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false)
  const [sorting, setSorting] = useState([])
  
  // Confirmation dialogs state
  const [confirmDialog, setConfirmDialog] = useState({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
    type: "warning",
    confirmText: "Confirm",
    cancelText: "Cancel"
  })

  // Fetch users list with backend search and pagination
  const { data: usersData, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["users", page, pageSize, filters],
    queryFn: async () => {
      const params = {
        page: page.toString(),
        page_size: pageSize.toString(),
      }
      // Backend search via search parameter
      if (filters.search) {
        params.search = filters.search
      }
      // Backend filters
      if (filters.is_active) {
        params.is_active = filters.is_active
      }
      if (filters.role) {
        params.role = filters.role
      }
      const response = await userService.getUsers(params)
      if (!response.data || !Array.isArray(response.data.results)) {
        return Array.isArray(response.data) 
          ? { results: response.data, count: response.data.length, next: null, previous: null }
          : { results: [], count: 0, next: null, previous: null }
      }
      return response.data
    },
    enabled: canManageUsers,
  })

  // Fetch stats from backend API
  const { data: statsData, isLoading: isLoadingStats } = useQuery({
    queryKey: ["user-stats", filters],
    queryFn: async () => {
      const params = {}
      // Apply same filters to stats query for accurate counts
      if (filters.search) {
        params.search = filters.search
      }
      if (filters.is_active) {
        params.is_active = filters.is_active
      }
      if (filters.role) {
        params.role = filters.role
      }
      try {
        const response = await userService.getUserStats(params)
        return response.data || { total: 0, active: 0, inactive: 0, admins: 0, users: 0 }
      } catch (error) {
        console.error("Error fetching user stats:", error)
        return { total: 0, active: 0, inactive: 0, admins: 0, users: 0 }
      }
    },
    enabled: canManageUsers,
  })

  // Mutations - defined before columns to avoid initialization errors
  const createUserMutation = useMutation({
    mutationFn: async (userData) => {
      if (!userData.username || !userData.email || !userData.password) {
        throw new Error("Username, email, and password are required")
      }
      const response = await userService.createUser(userData)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["users"])
      queryClient.invalidateQueries(["user-stats"])
      setIsCreateModalOpen(false)
      toast.success("User created successfully")
    },
    onError: (error) => toast.error(`Failed to create user: ${error.message}`)
  })

  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }) => {
      const response = await userService.updateUser(id, data)
      return response.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries(["users"])
      queryClient.invalidateQueries(["user-stats"])
      setIsEditModalOpen(false)
      toast.success("User updated successfully")
    },
    onError: (error) => toast.error(`Failed to update user: ${error.message}`)
  })

  const toggleUserStatusMutation = useMutation({
    mutationFn: async ({ id, is_active }) => {
      const response = await userService.patchUser(id, { is_active })
      return response.data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries(["users"])
      queryClient.invalidateQueries(["user-stats"])
      toast.success(`User ${data.is_active ? "activated" : "deactivated"} successfully`)
    },
    onError: (error) => toast.error(`Failed to update user status: ${error.message}`)
  })

  // Table columns definition
  const columns = useMemo(() => [
    columnHelper.accessor("username", {
      header: "User",
      cell: (info) => {
        const user = info.row.original
        return (
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0 h-10 w-10 rounded-full flex items-center justify-center font-semibold text-white text-sm" style={{ background: 'linear-gradient(135deg, #E42527 0%, #F9B21D 100%)' }}>
              {user.username?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div>
              <div className="text-sm font-semibold" style={{ color: '#1A1A1A' }}>{user.username}</div>
              <div className="text-xs" style={{ color: '#6B7280' }}>{user.email}</div>
            </div>
          </div>
        )
      },
    }),
    columnHelper.accessor("role", {
      header: "Role",
      cell: (info) => {
        const role = info.getValue()
        return (
          <span
            className="px-2.5 py-1 inline-flex text-xs font-semibold rounded-md"
            style={{
              backgroundColor: role === "SuperAdmin" ? '#F3E8FF' : role === "Admin" ? '#FEF2F2' : '#ECFDF5',
              color: role === "SuperAdmin" ? '#7C3AED' : role === "Admin" ? '#E42527' : '#059669'
            }}
          >
            {role}
          </span>
        )
      },
    }),
    columnHelper.accessor("is_active", {
      header: "Status",
      cell: (info) => {
        const isActive = info.getValue()
        return (
          <span
            className="px-2.5 py-1 inline-flex text-xs font-semibold rounded-md items-center gap-1"
            style={{
              backgroundColor: isActive ? '#ECFDF5' : '#FEF2F2',
              color: isActive ? '#059669' : '#E42527'
            }}
          >
            {isActive ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
            {isActive ? "Active" : "Inactive"}
          </span>
        )
      },
    }),
    columnHelper.accessor("date_joined", {
      header: "Joined",
      cell: (info) => {
        const date = new Date(info.getValue())
        return (
          <span className="text-sm" style={{ color: '#6B7280' }}>
            {date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
          </span>
        )
      },
    }),
    columnHelper.display({
      id: "actions",
      header: "Actions",
      cell: (info) => {
        const user = info.row.original
        return (
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => {
                setSelectedUser(user)
                setIsDetailsModalOpen(true)
              }}
              className="p-2 rounded-lg transition-all duration-200"
              style={{ color: '#6B7280' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#F3F4F6'
                e.currentTarget.style.color = '#E42527'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent'
                e.currentTarget.style.color = '#6B7280'
              }}
              title="View Details"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setConfirmDialog({
                  isOpen: true,
                  title: "Edit User",
                  message: `Are you sure you want to edit ${user.username}?`,
                  onConfirm: () => {
                    setSelectedUser(user)
                    setIsEditModalOpen(true)
                  },
                  type: "info",
                  confirmText: "Edit",
                  cancelText: "Cancel"
                })
              }}
              className="p-2 rounded-lg transition-all duration-200"
              style={{ color: '#6B7280' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#F3F4F6'
                e.currentTarget.style.color = '#E42527'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent'
                e.currentTarget.style.color = '#6B7280'
              }}
              title="Edit User"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                setConfirmDialog({
                  isOpen: true,
                  title: user.is_active ? "Deactivate User" : "Activate User",
                  message: `Are you sure you want to ${user.is_active ? 'deactivate' : 'activate'} ${user.username}?`,
                  onConfirm: () => {
                    toggleUserStatusMutation.mutate({ id: user.id, is_active: !user.is_active })
                  },
                  type: user.is_active ? "warning" : "info",
                  confirmText: user.is_active ? "Deactivate" : "Activate",
                  cancelText: "Cancel"
                })
              }}
              className="p-2 rounded-lg transition-all duration-200"
              style={{ color: user.is_active ? '#E42527' : '#059669' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = user.is_active ? '#FEF2F2' : '#ECFDF5'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent'
              }}
              title={user.is_active ? "Deactivate" : "Activate"}
            >
              {user.is_active ? <XCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
            </button>
          </div>
        )
      },
    }),
  ], [toggleUserStatusMutation])

  const table = useReactTable({
    data: usersData?.results || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    state: {
      sorting,
    },
    onSortingChange: setSorting,
    manualPagination: true,
    pageCount: usersData ? Math.ceil(usersData.count / pageSize) : 0,
  })

  const debouncedSearch = useMemo(
    () => debounce((value) => {
      setFilters((prev) => ({ ...prev, search: value }))
      setPage(1)
    }, 500),
    []
  )

  // Use stats from backend API
  const stats = useMemo(() => {
    return statsData || { total: 0, active: 0, inactive: 0, admins: 0, users: 0 }
  }, [statsData])

  if (!canManageUsers) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-8">
        <WidgetCard>
          <div className="text-center py-12">
            <div className="w-20 h-20 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: '#FEF2F2' }}>
              <Shield className="w-10 h-10" style={{ color: '#E42527' }} />
            </div>
            <h2 className="text-2xl font-bold mb-2" style={{ color: '#1A1A1A' }}>Access Denied</h2>
            <p className="mb-6" style={{ color: '#6B7280' }}>You don't have permission to manage users.</p>
            <button
              onClick={() => navigate("/dashboard")}
              className="px-6 py-3 rounded-xl font-semibold transition-all duration-200"
              style={{ backgroundColor: '#E42527', color: '#FFFFFF' }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#C71E23'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#E42527'}
            >
              Go to Dashboard
            </button>
          </div>
        </WidgetCard>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-1" style={{ color: '#1A1A1A', letterSpacing: '-0.02em' }}>User Management</h1>
          <p className="text-sm" style={{ color: '#6B7280' }}>Manage users, roles, and permissions across your organization</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => refetch()}
            className="px-4 py-2.5 rounded-xl font-medium transition-all duration-200 flex items-center gap-2"
            style={{ backgroundColor: '#FFFFFF', color: '#6B7280', border: '1px solid #E5E7EB' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#F9FAFB'
              e.currentTarget.style.borderColor = '#E42527'
              e.currentTarget.style.color = '#E42527'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#FFFFFF'
              e.currentTarget.style.borderColor = '#E5E7EB'
              e.currentTarget.style.color = '#6B7280'
            }}
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <button
            onClick={() => navigate("/admin/login-attempts")}
            className="px-4 py-2.5 rounded-xl font-medium transition-all duration-200 flex items-center gap-2"
            style={{ backgroundColor: '#FFFFFF', color: '#6B7280', border: '1px solid #E5E7EB' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#F9FAFB'
              e.currentTarget.style.borderColor = '#E42527'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#FFFFFF'
              e.currentTarget.style.borderColor = '#E5E7EB'
            }}
          >
            <Shield className="w-4 h-4" />
            Login Attempts
          </button>
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="px-5 py-2.5 rounded-xl font-semibold transition-all duration-200 flex items-center gap-2"
            style={{ backgroundColor: '#E42527', color: '#FFFFFF', boxShadow: '0 2px 4px rgba(228, 37, 39, 0.2)' }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#C71E23'
              e.currentTarget.style.transform = 'translateY(-1px)'
              e.currentTarget.style.boxShadow = '0 4px 8px rgba(228, 37, 39, 0.3)'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#E42527'
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = '0 2px 4px rgba(228, 37, 39, 0.2)'
            }}
          >
            <Plus className="w-4 h-4" />
            Create User
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <WidgetCard>
          <div className="flex items-center justify-between">
          <div>
              <p className="text-xs font-medium mb-1" style={{ color: '#6B7280' }}>Total Users</p>
              {isLoadingStats ? (
                <div className="h-8 w-16 bg-gray-200 rounded animate-pulse"></div>
              ) : (
                <h3 className="text-2xl font-semibold" style={{ color: '#1A1A1A' }}>{stats.total}</h3>
              )}
            </div>
            <div className="p-2.5 rounded-lg" style={{ backgroundColor: '#E4252715' }}>
              <Users className="w-5 h-5" style={{ color: '#E42527' }} />
            </div>
          </div>
        </WidgetCard>
        <WidgetCard>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: '#6B7280' }}>Active</p>
              {isLoadingStats ? (
                <div className="h-8 w-16 bg-gray-200 rounded animate-pulse"></div>
              ) : (
                <h3 className="text-2xl font-semibold" style={{ color: '#059669' }}>{stats.active}</h3>
              )}
            </div>
            <div className="p-2.5 rounded-lg" style={{ backgroundColor: '#05966915' }}>
              <CheckCircle className="w-5 h-5" style={{ color: '#059669' }} />
            </div>
          </div>
        </WidgetCard>
        <WidgetCard>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: '#6B7280' }}>Inactive</p>
              {isLoadingStats ? (
                <div className="h-8 w-16 bg-gray-200 rounded animate-pulse"></div>
              ) : (
                <h3 className="text-2xl font-semibold" style={{ color: '#E42527' }}>{stats.inactive}</h3>
              )}
            </div>
            <div className="p-2.5 rounded-lg" style={{ backgroundColor: '#E4252715' }}>
              <XCircle className="w-5 h-5" style={{ color: '#E42527' }} />
            </div>
          </div>
        </WidgetCard>
        <WidgetCard>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: '#6B7280' }}>Admins</p>
              {isLoadingStats ? (
                <div className="h-8 w-16 bg-gray-200 rounded animate-pulse"></div>
              ) : (
                <h3 className="text-2xl font-semibold" style={{ color: '#7C3AED' }}>{stats.admins}</h3>
              )}
            </div>
            <div className="p-2.5 rounded-lg" style={{ backgroundColor: '#7C3AED15' }}>
              <Shield className="w-5 h-5" style={{ color: '#7C3AED' }} />
            </div>
          </div>
        </WidgetCard>
        <WidgetCard>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium mb-1" style={{ color: '#6B7280' }}>Regular Users</p>
              {isLoadingStats ? (
                <div className="h-8 w-16 bg-gray-200 rounded animate-pulse"></div>
              ) : (
                <h3 className="text-2xl font-semibold" style={{ color: '#059669' }}>{stats.users}</h3>
              )}
            </div>
            <div className="p-2.5 rounded-lg" style={{ backgroundColor: '#05966915' }}>
              <UserIcon className="w-5 h-5" style={{ color: '#059669' }} />
            </div>
          </div>
        </WidgetCard>
      </div>

      {/* Search and Filters */}
      <WidgetCard>
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2" style={{ color: '#9CA3AF' }} />
              <input
                type="text"
              placeholder="Search users by name, email..."
                className="w-full pl-10 pr-4 py-2.5 rounded-lg border text-sm focus:outline-none transition-all"
                style={{ backgroundColor: '#FFFFFF', borderColor: '#E5E7EB', color: '#1A1A1A' }}
                onChange={(e) => debouncedSearch(e.target.value)}
                onFocus={(e) => {
                  e.currentTarget.style.borderColor = '#E42527'
                  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(228, 37, 39, 0.1)'
                }}
                onBlur={(e) => {
                  e.currentTarget.style.borderColor = '#E5E7EB'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              />
            </div>
          <div className="flex gap-2">
            <Select
              styles={filterSelectStyles}
              options={[
                { value: '', label: 'All Status' },
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
              value={filters.is_active 
                ? { value: filters.is_active, label: filters.is_active === 'true' ? 'Active' : 'Inactive' }
                : { value: '', label: 'All Status' }
              }
              onChange={(selected) => {
                setFilters((prev) => ({ ...prev, is_active: selected.value }))
                setPage(1)
              }}
              isSearchable={false}
              placeholder="All Status"
              className="react-select-container"
              classNamePrefix="react-select"
              menuPortalTarget={document.body}
              menuPosition="fixed"
            />
            <Select
              styles={filterSelectStyles}
              options={[
                { value: '', label: 'All Roles' },
                { value: 'SuperAdmin', label: 'SuperAdmin' },
                { value: 'Admin', label: 'Admin' },
                { value: 'User', label: 'User' },
              ]}
              value={filters.role
                ? { value: filters.role, label: filters.role }
                : { value: '', label: 'All Roles' }
              }
              onChange={(selected) => {
                setFilters((prev) => ({ ...prev, role: selected.value }))
                setPage(1)
              }}
              isSearchable={false}
              placeholder="All Roles"
              className="react-select-container"
              classNamePrefix="react-select"
              menuPortalTarget={document.body}
              menuPosition="fixed"
            />
          </div>
        </div>
      </WidgetCard>

      {/* User List Table */}
      <WidgetCard 
        title="Users" 
        icon={Users}
        headerAction={usersData?.count > 0 && (
          <span className="px-3 py-1 rounded-full text-xs font-semibold" style={{ backgroundColor: '#F3F4F6', color: '#6B7280' }}>
            {usersData.count} {usersData.count === 1 ? 'user' : 'users'}
          </span>
        )}
      >
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-4 animate-pulse">
                <div className="rounded-full h-12 w-12" style={{ backgroundColor: '#F3F4F6' }}></div>
                <div className="flex-1 space-y-2">
                  <div className="h-4 rounded w-1/4" style={{ backgroundColor: '#F3F4F6' }}></div>
                  <div className="h-3 rounded w-1/2" style={{ backgroundColor: '#F3F4F6' }}></div>
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center" style={{ backgroundColor: '#FEF2F2' }}>
              <AlertTriangle className="w-8 h-8" style={{ color: '#E42527' }} />
            </div>
            <h3 className="text-lg font-semibold mb-2" style={{ color: '#1A1A1A' }}>Error Loading Users</h3>
            <p className="text-sm mb-4" style={{ color: '#6B7280' }}>{error?.message || "Failed to load users"}</p>
            <button 
              onClick={() => refetch()} 
              className="px-5 py-2.5 rounded-lg font-semibold transition-all duration-200"
              style={{ backgroundColor: '#E42527', color: '#FFFFFF' }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#C71E23'}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#E42527'}
            >
              Retry
            </button>
          </div>
        ) : usersData?.results?.length > 0 ? (
          <>
            <div className="overflow-x-auto -mx-5 px-5">
              <table className="min-w-full">
                <thead>
                  {table.getHeaderGroups().map(headerGroup => (
                    <tr key={headerGroup.id} style={{ backgroundColor: '#F9FAFB' }}>
                      {headerGroup.headers.map(header => (
                        <th
                          key={header.id}
                          className="px-6 py-3.5 text-left text-xs font-semibold uppercase tracking-wider"
                          style={{ color: '#6B7280' }}
                        >
                          {header.column.getCanSort() ? (
                            <button
                              onClick={header.column.getToggleSortingHandler()}
                              className="flex items-center gap-2 hover:opacity-70 transition-opacity"
                            >
                              {flexRender(header.column.columnDef.header, header.getContext())}
                              {{
                                asc: <ArrowUp className="w-3 h-3" />,
                                desc: <ArrowDown className="w-3 h-3" />,
                              }[header.column.getIsSorted()] ?? <ArrowUpDown className="w-3 h-3 opacity-50" />}
                            </button>
                          ) : (
                            flexRender(header.column.columnDef.header, header.getContext())
                          )}
                        </th>
                      ))}
                  </tr>
                  ))}
                </thead>
                <tbody className="bg-white divide-y" style={{ borderColor: '#E5E7EB' }}>
                  {table.getRowModel().rows.map(row => (
                    <tr 
                      key={row.id}
                      className="transition-colors duration-150"
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F9FAFB'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#FFFFFF'}
                    >
                      {row.getVisibleCells().map(cell => (
                        <td key={cell.id} className="px-6 py-4 whitespace-nowrap">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {usersData.count > pageSize && (
              <div className="pt-4 mt-4 border-t flex items-center justify-between" style={{ borderColor: '#E5E7EB' }}>
                <div className="text-sm" style={{ color: '#6B7280' }}>
                  Showing <span className="font-semibold" style={{ color: '#1A1A1A' }}>{(page - 1) * pageSize + 1}</span> to{' '}
                  <span className="font-semibold" style={{ color: '#1A1A1A' }}>{Math.min(page * pageSize, usersData.count)}</span> of{' '}
                  <span className="font-semibold" style={{ color: '#1A1A1A' }}>{usersData.count}</span> users
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setPage(page - 1)}
                    disabled={page === 1}
                    className="px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{ backgroundColor: '#FFFFFF', color: '#6B7280', border: '1px solid #E5E7EB' }}
                    onMouseEnter={(e) => {
                      if (page !== 1) e.currentTarget.style.backgroundColor = '#F9FAFB'
                    }}
                    onMouseLeave={(e) => {
                      if (page !== 1) e.currentTarget.style.backgroundColor = '#FFFFFF'
                    }}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous
                  </button>
                  <button
                    onClick={() => setPage(page + 1)}
                    disabled={page >= Math.ceil(usersData.count / pageSize)}
                    className="px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{ backgroundColor: '#FFFFFF', color: '#6B7280', border: '1px solid #E5E7EB' }}
                    onMouseEnter={(e) => {
                      if (page < Math.ceil(usersData.count / pageSize)) e.currentTarget.style.backgroundColor = '#F9FAFB'
                    }}
                    onMouseLeave={(e) => {
                      if (page < Math.ceil(usersData.count / pageSize)) e.currentTarget.style.backgroundColor = '#FFFFFF'
                    }}
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-12">
            <Users className="w-16 h-16 mx-auto mb-3" style={{ color: '#D1D5DB' }} />
            <p className="text-sm font-semibold mb-1" style={{ color: '#6B7280' }}>No users found</p>
            <p className="text-xs" style={{ color: '#9CA3AF' }}>Try adjusting your filters or create a new user</p>
          </div>
        )}
      </WidgetCard>

      {/* Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={confirmDialog.isOpen}
        onClose={() => setConfirmDialog({ ...confirmDialog, isOpen: false })}
        onConfirm={confirmDialog.onConfirm}
        title={confirmDialog.title}
        message={confirmDialog.message}
        type={confirmDialog.type}
        confirmText={confirmDialog.confirmText}
        cancelText={confirmDialog.cancelText}
      />

      {/* Modals */}
      <Modal isOpen={isCreateModalOpen} onClose={() => setIsCreateModalOpen(false)} title="Create New User">
        <UserForm 
          onSubmit={(data) => {
            setConfirmDialog({
              isOpen: true,
              title: "Create User",
              message: `Are you sure you want to create a new user with email ${data.email}?`,
              onConfirm: () => createUserMutation.mutate(data),
              type: "info",
              confirmText: "Create",
              cancelText: "Cancel"
            })
          }}
          isLoading={createUserMutation.isLoading}
          onCancel={() => setIsCreateModalOpen(false)}
        />
      </Modal>

      <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)} title="Edit User">
        <UserForm
          user={selectedUser}
          onSubmit={(data) => {
            setConfirmDialog({
              isOpen: true,
              title: "Update User",
              message: `Are you sure you want to update ${selectedUser?.username}?`,
              onConfirm: () => updateUserMutation.mutate({ id: selectedUser.id, data }),
              type: "warning",
              confirmText: "Update",
              cancelText: "Cancel"
            })
          }}
          isLoading={updateUserMutation.isLoading}
          isEditMode={true}
          onCancel={() => setIsEditModalOpen(false)}
        />
      </Modal>

      <Modal isOpen={isDetailsModalOpen} onClose={() => setIsDetailsModalOpen(false)} title="User Details" maxWidth="lg">
        <UserDetails
          user={selectedUser}
          onEdit={() => {
            setIsDetailsModalOpen(false)
            setConfirmDialog({
              isOpen: true,
              title: "Edit User",
              message: `Are you sure you want to edit ${selectedUser?.username}?`,
              onConfirm: () => setIsEditModalOpen(true),
              type: "info",
              confirmText: "Edit",
              cancelText: "Cancel"
            })
          }}
          onToggleStatus={() => {
            setConfirmDialog({
              isOpen: true,
              title: selectedUser?.is_active ? "Deactivate User" : "Activate User",
              message: `Are you sure you want to ${selectedUser?.is_active ? 'deactivate' : 'activate'} ${selectedUser?.username}?`,
              onConfirm: () => {
            toggleUserStatusMutation.mutate({ id: selectedUser.id, is_active: !selectedUser.is_active })
            setIsDetailsModalOpen(false)
              },
              type: selectedUser?.is_active ? "warning" : "info",
              confirmText: selectedUser?.is_active ? "Deactivate" : "Activate",
              cancelText: "Cancel"
            })
          }}
        />
      </Modal>
    </div>
  )
}

// User Form Component - Modern Design
const UserForm = ({ user, onSubmit, isLoading, isEditMode = false, onCancel }) => {
  const [formData, setFormData] = useState({
    username: user?.username || "",
    email: user?.email || "",
    password: "",
    confirm_password: "",
    first_name: user?.first_name || "",
    last_name: user?.last_name || "",
    role: user?.role || "User",
    is_active: user?.is_active !== undefined ? user.is_active : true,
  })
  const [errors, setErrors] = useState({})

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }))
    // Clear error when user starts typing
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }))
    }
  }

  const validateForm = () => {
    const newErrors = {}
    if (!formData.username.trim()) newErrors.username = "Username is required"
    if (!formData.email.trim()) newErrors.email = "Email is required"
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = "Please enter a valid email address"
    if (!isEditMode && !formData.password) newErrors.password = "Password is required"
    if (!isEditMode && formData.password && formData.password.length < 8) newErrors.password = "Password must be at least 8 characters"
    if (!isEditMode && formData.password !== formData.confirm_password)
      newErrors.confirm_password = "Passwords do not match"
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (validateForm()) {
      // eslint-disable-next-line no-unused-vars
      const { confirm_password, ...submitData } = formData
      if (isEditMode && !submitData.password) {
        // eslint-disable-next-line no-unused-vars
        const { password, ...dataWithoutPassword } = submitData
        onSubmit(dataWithoutPassword)
      } else {
        onSubmit(submitData)
      }
    }
  }

  const InputField = ({ label, name, type = "text", icon: Icon, required = false, placeholder, helpText, error }) => {
    const hasError = !!error
    const value = formData[name]
    
    return (
      <div>
        <label className="block text-sm font-semibold mb-2" style={{ color: '#374151' }}>
          {label} {required && <span style={{ color: '#E42527' }}>*</span>}
        </label>
        <div className="relative">
          {Icon && (
            <div className="absolute left-4 top-1/2 transform -translate-y-1/2 pointer-events-none">
              <Icon className="w-5 h-5" style={{ color: hasError ? '#E42527' : '#9CA3AF' }} />
            </div>
          )}
          <input
            type={type}
            name={name}
            value={value}
            onChange={handleChange}
            placeholder={placeholder}
            className={`w-full ${Icon ? 'pl-12' : 'pl-4'} pr-4 py-3 rounded-xl border text-sm focus:outline-none transition-all duration-200`}
            style={{
              backgroundColor: '#FFFFFF',
              borderColor: hasError ? '#E42527' : '#E5E7EB',
              color: '#1A1A1A',
              fontSize: '14px',
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = hasError ? '#E42527' : '#E42527'
              e.currentTarget.style.boxShadow = hasError 
                ? '0 0 0 3px rgba(228, 37, 39, 0.1)' 
                : '0 0 0 3px rgba(228, 37, 39, 0.1)'
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = hasError ? '#E42527' : '#E5E7EB'
              e.currentTarget.style.boxShadow = 'none'
            }}
          />
        </div>
        {helpText && !error && (
          <p className="mt-1.5 text-xs" style={{ color: '#6B7280' }}>{helpText}</p>
        )}
        {error && (
          <div className="mt-1.5 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" style={{ color: '#E42527' }} />
            <p className="text-xs font-medium" style={{ color: '#E42527' }}>{error}</p>
          </div>
        )}
      </div>
    )
  }

  const SelectField = ({ label, name, icon: Icon, required = false, options, error }) => {
    const hasError = !!error
    const currentValue = options.find(opt => opt.value === formData[name]) || null
    
    const iconStyles = {
      ...customSelectStyles,
      control: (base, state) => ({
        ...customSelectStyles.control(base, { ...state, hasError }),
        paddingLeft: Icon ? '48px' : '16px',
      }),
      valueContainer: (base) => ({
        ...base,
        paddingLeft: Icon ? '0' : '0',
      }),
    }
    
    return (
      <div>
        <label className="block text-sm font-semibold mb-2" style={{ color: '#374151' }}>
          {label} {required && <span style={{ color: '#E42527' }}>*</span>}
        </label>
        <div className="relative">
          {Icon && (
            <div className="absolute left-4 top-1/2 transform -translate-y-1/2 pointer-events-none" style={{ zIndex: 1 }}>
              <Icon className="w-5 h-5" style={{ color: hasError ? '#E42527' : '#9CA3AF' }} />
            </div>
          )}
          <Select
            styles={iconStyles}
            options={options}
            value={currentValue}
            onChange={(selected) => {
              const syntheticEvent = {
                target: {
                  name,
                  value: selected ? selected.value : '',
                },
              }
              handleChange(syntheticEvent)
            }}
            isSearchable={false}
            placeholder={`Select ${label.toLowerCase()}`}
            className="react-select-container"
            classNamePrefix="react-select"
            menuPortalTarget={document.body}
            menuPosition="fixed"
          />
        </div>
        {error && (
          <div className="mt-1.5 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" style={{ color: '#E42527' }} />
            <p className="text-xs font-medium" style={{ color: '#E42527' }}>{error}</p>
          </div>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Basic Information Section */}
      <div className="space-y-5">
        <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: '#E5E7EB' }}>
          <UserCircle className="w-5 h-5" style={{ color: '#E42527' }} />
          <h3 className="text-base font-bold" style={{ color: '#111827' }}>Basic Information</h3>
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <InputField
            label="First Name"
            name="first_name"
            icon={UserIcon}
            placeholder="Enter first name"
          />
          <InputField
            label="Last Name"
            name="last_name"
            icon={UserIcon}
            placeholder="Enter last name"
          />
        </div>

        <InputField
          label="Username"
          name="username"
          icon={UserIcon}
          required
          placeholder="Enter username"
          error={errors.username}
        />

        <InputField
          label="Email Address"
          name="email"
          type="email"
          icon={Mail}
          required
          placeholder="user@example.com"
          error={errors.email}
        />
      </div>

      {/* Account Security Section */}
      <div className="space-y-5">
        <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: '#E5E7EB' }}>
          <Lock className="w-5 h-5" style={{ color: '#E42527' }} />
          <h3 className="text-base font-bold" style={{ color: '#111827' }}>Account Security</h3>
        </div>

        <InputField
          label="Password"
          name="password"
          type="password"
          icon={KeyRound}
          required={!isEditMode}
          placeholder={isEditMode ? "Leave blank to keep current password" : "Enter password"}
          helpText={isEditMode ? "Leave blank to keep current password" : "Must be at least 8 characters"}
          error={errors.password}
        />

        {!isEditMode && (
          <InputField
            label="Confirm Password"
            name="confirm_password"
            type="password"
            icon={KeyRound}
            required
            placeholder="Confirm your password"
            error={errors.confirm_password}
          />
        )}
      </div>

      {/* Role & Permissions Section */}
      <div className="space-y-5">
        <div className="flex items-center gap-2 pb-2 border-b" style={{ borderColor: '#E5E7EB' }}>
          <Shield className="w-5 h-5" style={{ color: '#E42527' }} />
          <h3 className="text-base font-bold" style={{ color: '#111827' }}>Role & Permissions</h3>
        </div>

        <SelectField
          label="User Role"
          name="role"
          icon={Shield}
          options={[
            { value: "User", label: "User" },
            { value: "Admin", label: "Admin" },
            { value: "SuperAdmin", label: "Super Admin" },
          ]}
          error={errors.role}
        />

        <div className="p-5 rounded-xl transition-all duration-200" style={{ 
          backgroundColor: formData.is_active ? '#ECFDF5' : '#F9FAFB', 
          border: `2px solid ${formData.is_active ? '#A7F3D0' : '#E5E7EB'}` 
        }}>
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              name="is_active"
              checked={formData.is_active}
              onChange={handleChange}
              className="h-5 w-5 rounded cursor-pointer"
              style={{ accentColor: '#E42527' }}
            />
            <div className="flex-1">
              <label className="text-sm font-semibold cursor-pointer block" style={{ color: '#374151' }}>
                Active User Account
              </label>
              <p className="text-xs mt-1" style={{ color: '#6B7280' }}>
                {formData.is_active 
                  ? "This user can log in and access the system" 
                  : "This user account will be deactivated"}
              </p>
            </div>
            {formData.is_active ? (
              <CheckCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#059669' }} />
            ) : (
              <XCircle className="w-5 h-5 flex-shrink-0" style={{ color: '#9CA3AF' }} />
            )}
          </div>
        </div>
      </div>

      {/* Form Actions */}
      <div className="flex justify-end gap-3 pt-6 border-t" style={{ borderColor: '#E5E7EB' }}>
        <button
          type="button"
          onClick={onCancel}
          disabled={isLoading}
          className="px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-200 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ backgroundColor: '#FFFFFF', color: '#374151', border: '1px solid #D1D5DB' }}
          onMouseEnter={(e) => {
            if (!isLoading) {
              e.currentTarget.style.backgroundColor = '#F9FAFB'
              e.currentTarget.style.borderColor = '#9CA3AF'
            }
          }}
          onMouseLeave={(e) => {
            if (!isLoading) {
              e.currentTarget.style.backgroundColor = '#FFFFFF'
              e.currentTarget.style.borderColor = '#D1D5DB'
            }
          }}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isLoading}
          className="px-6 py-3 rounded-xl text-sm font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm flex items-center gap-2"
          style={{ backgroundColor: isLoading ? '#9CA3AF' : '#E42527', color: '#FFFFFF' }}
          onMouseEnter={(e) => {
            if (!isLoading) {
              e.currentTarget.style.backgroundColor = '#C71E23'
              e.currentTarget.style.transform = 'translateY(-1px)'
              e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
            }
          }}
          onMouseLeave={(e) => {
            if (!isLoading) {
              e.currentTarget.style.backgroundColor = '#E42527'
              e.currentTarget.style.transform = 'translateY(0)'
              e.currentTarget.style.boxShadow = 'none'
            }
          }}
        >
          {isLoading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Saving...
            </>
          ) : isEditMode ? (
            <>
              <CheckCircle className="w-4 h-4" />
              Update User
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" />
              Create User
            </>
          )}
        </button>
      </div>
    </form>
  )
}

// User Details Component - Modern Design
const UserDetails = ({ user, onEdit, onToggleStatus }) => {
  if (!user) return null

  return (
    <div className="space-y-6">
      {/* User Profile Header - Enhanced */}
      <div className="flex items-start gap-5 pb-6 border-b" style={{ borderColor: '#E5E7EB' }}>
        <div className="h-20 w-20 rounded-2xl flex items-center justify-center flex-shrink-0 font-bold text-2xl text-white shadow-lg" style={{ background: 'linear-gradient(135deg, #E42527 0%, #F9B21D 100%)' }}>
          {user.username?.charAt(0).toUpperCase() || 'U'}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-2xl font-bold mb-1.5" style={{ color: '#111827', letterSpacing: '-0.01em' }}>{user.username}</h3>
          <p className="text-sm mb-3" style={{ color: '#6B7280' }}>{user.email}</p>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className="px-3 py-1.5 inline-flex text-xs font-semibold rounded-lg items-center gap-1.5 shadow-sm"
              style={{
                backgroundColor: user.is_active ? '#ECFDF5' : '#FEF2F2',
                color: user.is_active ? '#059669' : '#E42527',
                border: `1px solid ${user.is_active ? '#A7F3D0' : '#FECACA'}`
              }}
            >
              {user.is_active ? <CheckCircle className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
              {user.is_active ? "Active" : "Inactive"}
            </span>
            <span
              className="px-3 py-1.5 inline-flex text-xs font-semibold rounded-lg shadow-sm"
              style={{
                backgroundColor: user.role === "SuperAdmin" ? '#F3E8FF' : user.role === "Admin" ? '#FEF2F2' : '#ECFDF5',
                color: user.role === "SuperAdmin" ? '#7C3AED' : user.role === "Admin" ? '#E42527' : '#059669',
                border: `1px solid ${user.role === "SuperAdmin" ? '#C4B5FD' : user.role === "Admin" ? '#FECACA' : '#A7F3D0'}`
              }}
            >
              {user.role}
            </span>
          </div>
        </div>
      </div>

      {/* User Information Grid - Enhanced */}
      <div className="grid grid-cols-2 gap-5">
        <div className="p-4 rounded-xl" style={{ backgroundColor: '#F9FAFB', border: '1px solid #E5E7EB' }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 rounded-lg" style={{ backgroundColor: '#FFFFFF' }}>
              <UserIcon className="w-4 h-4" style={{ color: '#E42527' }} />
          </div>
            <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: '#6B7280' }}>Full Name</h4>
          </div>
          <p className="text-sm font-semibold" style={{ color: '#111827' }}>
            {user.first_name && user.last_name ? `${user.first_name} ${user.last_name}` : <span style={{ color: '#9CA3AF' }}>Not provided</span>}
          </p>
        </div>
        <div className="p-4 rounded-xl" style={{ backgroundColor: '#F9FAFB', border: '1px solid #E5E7EB' }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 rounded-lg" style={{ backgroundColor: '#FFFFFF' }}>
              <Mail className="w-4 h-4" style={{ color: '#E42527' }} />
          </div>
            <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: '#6B7280' }}>Email</h4>
        </div>
          <p className="text-sm font-semibold" style={{ color: '#111827' }}>{user.email}</p>
        </div>
        <div className="p-4 rounded-xl" style={{ backgroundColor: '#F9FAFB', border: '1px solid #E5E7EB' }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 rounded-lg" style={{ backgroundColor: '#FFFFFF' }}>
              <Shield className="w-4 h-4" style={{ color: '#E42527' }} />
            </div>
            <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: '#6B7280' }}>Role</h4>
          </div>
          <span
            className="px-3 py-1.5 inline-flex text-xs font-semibold rounded-lg shadow-sm"
            style={{
              backgroundColor: user.role === "SuperAdmin" ? '#F3E8FF' : user.role === "Admin" ? '#FEF2F2' : '#ECFDF5',
              color: user.role === "SuperAdmin" ? '#7C3AED' : user.role === "Admin" ? '#E42527' : '#059669',
              border: `1px solid ${user.role === "SuperAdmin" ? '#C4B5FD' : user.role === "Admin" ? '#FECACA' : '#A7F3D0'}`
            }}
          >
            {user.role}
          </span>
        </div>
        <div className="p-4 rounded-xl" style={{ backgroundColor: '#F9FAFB', border: '1px solid #E5E7EB' }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="p-2 rounded-lg" style={{ backgroundColor: '#FFFFFF' }}>
              <Calendar className="w-4 h-4" style={{ color: '#E42527' }} />
          </div>
            <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: '#6B7280' }}>Joined Date</h4>
          </div>
          <p className="text-sm font-semibold" style={{ color: '#111827' }}>
            {new Date(user.date_joined).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
          </p>
        </div>
      </div>

      {/* Action Buttons - Enhanced */}
      <div className="flex justify-end gap-3 pt-6 border-t" style={{ borderColor: '#E5E7EB' }}>
        <button
          onClick={onEdit}
          className="px-6 py-3 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center gap-2 shadow-sm"
          style={{ backgroundColor: '#FFFFFF', color: '#374151', border: '1px solid #D1D5DB' }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#F9FAFB'
            e.currentTarget.style.borderColor = '#E42527'
            e.currentTarget.style.color = '#E42527'
            e.currentTarget.style.transform = 'translateY(-1px)'
            e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#FFFFFF'
            e.currentTarget.style.borderColor = '#D1D5DB'
            e.currentTarget.style.color = '#374151'
            e.currentTarget.style.transform = 'translateY(0)'
            e.currentTarget.style.boxShadow = 'none'
          }}
        >
          <Edit2 className="w-4 h-4" />
          Edit User
        </button>
        <button
          onClick={onToggleStatus}
          className="px-6 py-3 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center gap-2 shadow-sm"
          style={{ backgroundColor: user.is_active ? '#E42527' : '#059669', color: '#FFFFFF' }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = user.is_active ? '#C71E23' : '#047857'
            e.currentTarget.style.transform = 'translateY(-1px)'
            e.currentTarget.style.boxShadow = '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = user.is_active ? '#E42527' : '#059669'
            e.currentTarget.style.transform = 'translateY(0)'
            e.currentTarget.style.boxShadow = 'none'
          }}
        >
          {user.is_active ? (
            <>
              <XCircle className="w-4 h-4" />
              Deactivate User
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4" />
              Activate User
            </>
          )}
        </button>
      </div>
    </div>
  )
}

export default UserManagementPage
