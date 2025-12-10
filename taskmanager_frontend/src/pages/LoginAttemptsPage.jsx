"use client"

import { useState, useCallback } from "react"
import { useQuery } from "@tanstack/react-query"
import { format } from "date-fns"
import { api } from "../services/api"
import { getUserInfo } from "../shared/utils/auth"

const LoginAttemptsPage = () => {
  const [filters, setFilters] = useState({
    username: "",
    status: "",
    ip_address: "",
    date_from: "",
    date_to: "",
  })
  const [page, setPage] = useState(1)
  const user = getUserInfo()

  // Check if user has permission to view login attempts
  const canViewLoginAttempts = user?.role === "SuperAdmin"

  // Fetch login attempts with filters
  const {
    data: attemptsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["login-attempts", page, filters],
    queryFn: async () => {
      const params = new URLSearchParams()
      params.append("page", page.toString())

      // Add filters to params
      Object.entries(filters).forEach(([key, value]) => {
        if (value) params.append(key, value.toString())
      })

      const response = await api.get(`/auth/login-attempts/?${params.toString()}`)
      return response.data
    },
    enabled: canViewLoginAttempts,
  })

  // Handle filter changes
  const handleFilterChange = useCallback((name, value) => {
    setFilters((prev) => ({ ...prev, [name]: value }))
    setPage(1)
  }, [])

  // If user doesn't have permission
  if (!canViewLoginAttempts) {
    return (
      <div className="container mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center dark:bg-red-900 dark:border-red-800">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-12 w-12 text-red-500 mx-auto mb-4 dark:text-red-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m0 0v2m0-2h2m-2 0H9m3-3V8m0 0V6m0 2h2m-2 0H9"
            />
          </svg>
          <h2 className="text-xl font-semibold text-red-700 mb-2 dark:text-red-300">Access Denied</h2>
          <p className="text-red-600 mb-4 dark:text-red-400">You don't have permission to view login attempts.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold dark:text-white">Login Attempts</h1>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-6 dark:bg-neutral-800 dark:text-white">
        <h2 className="text-lg font-medium mb-4">Filters</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-sm font-medium mb-1 block dark:text-gray-300">Username</label>
            <input
              type="text"
              placeholder="Filter by username"
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
              value={filters.username}
              onChange={(e) => handleFilterChange("username", e.target.value)}
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block dark:text-gray-300">Status</label>
            <select
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
              value={filters.status}
              onChange={(e) => handleFilterChange("status", e.target.value)}
            >
              <option value="">All</option>
              <option value="success">Success</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block dark:text-gray-300">IP Address</label>
            <input
              type="text"
              placeholder="Filter by IP address"
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
              value={filters.ip_address}
              onChange={(e) => handleFilterChange("ip_address", e.target.value)}
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block dark:text-gray-300">Date From</label>
            <input
              type="date"
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
              value={filters.date_from}
              onChange={(e) => handleFilterChange("date_from", e.target.value)}
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block dark:text-gray-300">Date To</label>
            <input
              type="date"
              className="w-full px-4 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 dark:bg-neutral-700 dark:border-neutral-600 dark:text-white"
              value={filters.date_to}
              onChange={(e) => handleFilterChange("date_to", e.target.value)}
            />
          </div>

          <div className="flex items-end">
            <button
              onClick={() => {
                setFilters({
                  username: "",
                  status: "",
                  ip_address: "",
                  date_from: "",
                  date_to: "",
                })
                setPage(1)
              }}
              className="px-4 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 dark:bg-neutral-700 dark:text-gray-200 dark:hover:bg-neutral-600"
            >
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Login Attempts List */}
      <div className="bg-white rounded-lg shadow overflow-hidden dark:bg-neutral-800">
        <h2 className="text-lg font-medium p-6 border-b dark:text-white dark:border-neutral-700">Login Attempts Log</h2>

        {isLoading ? (
          <div className="p-6">
            <div className="animate-pulse space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center space-x-4">
                  <div className="h-4 bg-gray-200 rounded w-1/4 dark:bg-neutral-700"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/4 dark:bg-neutral-700"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/4 dark:bg-neutral-700"></div>
                  <div className="h-4 bg-gray-200 rounded w-1/4 dark:bg-neutral-700"></div>
                </div>
              ))}
            </div>
          </div>
        ) : isError ? (
          <div className="p-6 text-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-12 w-12 text-red-500 mx-auto mb-4 dark:text-red-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <h3 className="text-lg font-medium text-red-700 mb-2 dark:text-red-300">Error Loading Login Attempts</h3>
            <p className="text-red-600 mb-4 dark:text-red-400">{error?.message || "Failed to load login attempts"}</p>
            <button onClick={() => refetch()} className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700">
              Retry
            </button>
          </div>
        ) : attemptsData?.results?.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-neutral-700">
              <thead className="bg-gray-50 dark:bg-neutral-700">
                <tr>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-300"
                  >
                    Date & Time
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-300"
                  >
                    Username
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-300"
                  >
                    IP Address
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-300"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-300"
                  >
                    User Agent
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200 dark:bg-neutral-800 dark:divide-neutral-700">
                {attemptsData.results.map((attempt) => (
                  <tr key={attempt.id} className="hover:bg-gray-50 dark:hover:bg-neutral-700">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                      {format(new Date(attempt.timestamp), "MMM d, yyyy HH:mm:ss")}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                      {attempt.username}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-300">
                      {attempt.ip_address}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${
                          attempt.status === "success"
                            ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300"
                            : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300"
                        }`}
                      >
                        {attempt.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-300 max-w-xs truncate">
                      {attempt.user_agent}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6 text-center dark:text-white">
            <p className="text-gray-500 dark:text-gray-400">No login attempts found</p>
          </div>
        )}

        {/* Pagination */}
        {attemptsData?.count > 0 && (
          <div className="px-6 py-4 border-t flex items-center justify-between dark:border-neutral-700">
            <div className="text-sm text-gray-500 dark:text-gray-400">
              Showing {(page - 1) * 10 + 1} to {Math.min(page * 10, attemptsData.count)} of {attemptsData.count} login
              attempts
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
                className={`px-4 py-2 rounded-md ${
                  page === 1
                    ? "bg-gray-200 text-gray-500 cursor-not-allowed dark:bg-neutral-700 dark:text-gray-400"
                    : "bg-blue-500 text-white hover:bg-blue-600"
                }`}
              >
                Previous
              </button>
              <button
                onClick={() => setPage(page + 1)}
                disabled={page >= Math.ceil(attemptsData.count / 10)}
                className={`px-4 py-2 rounded-md ${
                  page >= Math.ceil(attemptsData.count / 10)
                    ? "bg-gray-200 text-gray-500 cursor-not-allowed dark:bg-neutral-700 dark:text-gray-400"
                    : "bg-blue-500 text-white hover:bg-blue-600"
                }`}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Export Options */}
      <div className="flex justify-end space-x-2">
        <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 flex items-center dark:bg-neutral-700 dark:text-gray-200 dark:hover:bg-neutral-600">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
          Export CSV
        </button>
        <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 flex items-center dark:bg-neutral-700 dark:text-gray-200 dark:hover:bg-neutral-600">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M6 2a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V7.414A2 2 0 0015.414 6L12 2.586A2 2 0 0010.586 2H6zm5 6a1 1 0 10-2 0v3.586l-1.293-1.293a1 1 0 10-1.414 1.414l3 3a1 1 0 001.414 0l3-3a1 1 0 00-1.414-1.414L11 11.586V8z"
              clipRule="evenodd"
            />
          </svg>
          Export PDF
        </button>
      </div>
    </div>
  )
}

export default LoginAttemptsPage
