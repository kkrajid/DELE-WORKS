"use client"
import { useState, useCallback, useMemo, useEffect } from "react"
import { useParams, useNavigate } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { format, subDays, startOfMonth, endOfMonth } from "date-fns"
import { Bar, Pie, Line } from "react-chartjs-2"
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js"
import { api } from "../services/api"
import { getUserInfo } from "../shared/utils/auth"

// Register ChartJS components
ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Title, Tooltip, Legend)

const TaskReportPage = () => {
  const { projectId } = useParams()
  const navigate = useNavigate()
  const user = useMemo(() => getUserInfo(), [])

  // Check if user has permission to view reports
  const canViewReports = useMemo(() => ["SuperAdmin", "Admin"].includes(user?.role), [user?.role])

  // Date range state
  const [dateRange, setDateRange] = useState({
    startDate: format(subDays(new Date(), 30), "yyyy-MM-dd"),
    endDate: format(new Date(), "yyyy-MM-dd"),
  })

  // Report type state
  const [reportType, setReportType] = useState("status")
  const [isLoading, setIsLoading] = useState(false)
  const [reportData, setReportData] = useState(null)
  const [error, setError] = useState(null)

  // Fetch project details if projectId is provided
  const { data: projectData } = useQuery({
    queryKey: ["project-details", projectId],
    queryFn: async () => {
      const response = await api.get(`/projects/${projectId}/`)
      return response.data
    },
    enabled: !!projectId,
  })

  // Fetch tasks to generate reports manually
  const { data: tasksData } = useQuery({
    queryKey: ["tasks-for-reports", projectId, dateRange],
    queryFn: async () => {
      const params = new URLSearchParams()

      if (projectId) {
        params.append("project", projectId)
      }

      // Add date filters if API supports them
      params.append("start_date", dateRange.startDate)
      params.append("end_date", dateRange.endDate)

      // Get all tasks (no pagination for reports)
      params.append("limit", "1000")

      try {
        const response = await api.get(`/tasks/?${params.toString()}`)
        return response.data
      } catch (error) {
        console.error("Error fetching tasks for reports:", error)
        return { results: [] }
      }
    },
    enabled: canViewReports,
  })

  // Generate report data from tasks
  const generateReportData = useCallback(() => {
    if (!tasksData?.results || tasksData.results.length === 0) {
      return null
    }

    const tasks = tasksData.results

    // Calculate basic stats
    const totalTasks = tasks.length
    const completedTasks = tasks.filter((task) => task.status === "Completed").length
    const overdueTasks = tasks.filter((task) => {
      if (!task.due_date) return false
      return new Date(task.due_date) < new Date() && task.status !== "Completed"
    }).length
    const completionRate = totalTasks > 0 ? completedTasks / totalTasks : 0

    // Create report data structure
    const reportData = {
      total_tasks: totalTasks,
      completed_tasks: completedTasks,
      overdue_tasks: overdueTasks,
      completion_rate: completionRate,
    }

    // Status distribution
    const statusCounts = {}
    tasks.forEach((task) => {
      statusCounts[task.status] = (statusCounts[task.status] || 0) + 1
    })
    reportData.status_distribution = Object.keys(statusCounts).map((status) => ({
      status,
      count: statusCounts[status],
    }))

    // Priority distribution
    const priorityCounts = {}
    tasks.forEach((task) => {
      priorityCounts[task.priority] = (priorityCounts[task.priority] || 0) + 1
    })
    reportData.priority_distribution = Object.keys(priorityCounts).map((priority) => ({
      priority,
      count: priorityCounts[priority],
    }))

    // Assignee distribution
    const assigneeCounts = {}
    tasks.forEach((task) => {
      const assigneeId = task.assigned_to || "unassigned"
      const assigneeName = task.assigned_to_name || "Unassigned"

      if (!assigneeCounts[assigneeId]) {
        assigneeCounts[assigneeId] = {
          assignee_id: assigneeId,
          assignee_name: assigneeName,
          count: 0,
        }
      }
      assigneeCounts[assigneeId].count++
    })
    reportData.assignee_distribution = Object.values(assigneeCounts)

    // Completion trend (simplified)
    // Create a date range for the last 7 days
    const completionTrend = []
    for (let i = 6; i >= 0; i--) {
      const date = format(subDays(new Date(), i), "yyyy-MM-dd")
      const dateObj = new Date(date)

      // Count tasks completed on this date
      const completedCount = tasks.filter((task) => {
        if (!task.completed_at) return false
        const completedDate = new Date(task.completed_at)
        return format(completedDate, "yyyy-MM-dd") === date
      }).length

      // Count tasks created on this date
      const createdCount = tasks.filter((task) => {
        if (!task.created_at) return false
        const createdDate = new Date(task.created_at)
        return format(createdDate, "yyyy-MM-dd") === date
      }).length

      completionTrend.push({
        date: format(dateObj, "MM/dd"),
        completed_count: completedCount,
        created_count: createdCount,
      })
    }
    reportData.completion_trend = completionTrend

    return reportData
  }, [tasksData])

  // Generate report when tasks data changes
  useEffect(() => {
    if (canViewReports && tasksData) {
      setIsLoading(true)
      try {
        const generatedData = generateReportData()
        setReportData(generatedData)
        setError(null)
      } catch (err) {
        console.error("Error generating report:", err)
        setError("Failed to generate report data")
      } finally {
        setIsLoading(false)
      }
    }
  }, [canViewReports, tasksData, generateReportData])

  // Handle date range change
  const handleDateRangeChange = useCallback((range) => {
    setDateRange(range)
  }, [])

  // Handle report type change
  const handleReportTypeChange = useCallback((type) => {
    setReportType(type)
  }, [])

  // Navigate back
  const handleBack = useCallback(() => {
    navigate(projectId ? `/projects/${projectId}/tasks` : "/tasks")
  }, [navigate, projectId])

  // Retry loading
  const handleRetry = useCallback(() => {
    // Force refetch tasks
    setIsLoading(true)
    setTimeout(() => {
      setIsLoading(false)
    }, 500)
  }, [])

  // Predefined date ranges
  const predefinedRanges = useMemo(
    () => [
      {
        label: "Last 7 days",
        range: {
          startDate: format(subDays(new Date(), 7), "yyyy-MM-dd"),
          endDate: format(new Date(), "yyyy-MM-dd"),
        },
      },
      {
        label: "Last 30 days",
        range: {
          startDate: format(subDays(new Date(), 30), "yyyy-MM-dd"),
          endDate: format(new Date(), "yyyy-MM-dd"),
        },
      },
      {
        label: "This month",
        range: {
          startDate: format(startOfMonth(new Date()), "yyyy-MM-dd"),
          endDate: format(endOfMonth(new Date()), "yyyy-MM-dd"),
        },
      },
    ],
    [],
  )

  // Prepare chart data based on report type
  const chartData = useMemo(() => {
    if (!reportData) return null

    switch (reportType) {
      case "status":
        return {
          labels: reportData.status_distribution?.map((item) => item.status) || [],
          datasets: [
            {
              label: "Tasks by Status",
              data: reportData.status_distribution?.map((item) => item.count) || [],
              backgroundColor: ["#3b82f6", "#eab308", "#22c55e", "#ef4444", "#a855f7"],
            },
          ],
        }
      case "priority":
        return {
          labels: reportData.priority_distribution?.map((item) => item.priority) || [],
          datasets: [
            {
              label: "Tasks by Priority",
              data: reportData.priority_distribution?.map((item) => item.count) || [],
              backgroundColor: ["#ef4444", "#eab308", "#22c55e"],
            },
          ],
        }
      case "assignee":
        return {
          labels: reportData.assignee_distribution?.map((item) => item.assignee_name || "Unassigned") || [],
          datasets: [
            {
              label: "Tasks by Assignee",
              data: reportData.assignee_distribution?.map((item) => item.count) || [],
              backgroundColor: ["#3b82f6", "#ef4444", "#22c55e", "#eab308", "#a855f7", "#ec4899", "#14b8a6", "#f97316"],
            },
          ],
        }
      case "completion":
        return {
          labels: reportData.completion_trend?.map((item) => item.date) || [],
          datasets: [
            {
              label: "Completed Tasks",
              data: reportData.completion_trend?.map((item) => item.completed_count) || [],
              borderColor: "#22c55e",
              backgroundColor: "rgba(34, 197, 94, 0.2)",
              tension: 0.1,
            },
            {
              label: "Created Tasks",
              data: reportData.completion_trend?.map((item) => item.created_count) || [],
              borderColor: "#3b82f6",
              backgroundColor: "rgba(59, 130, 246, 0.2)",
              tension: 0.1,
            },
          ],
        }
      default:
        return null
    }
  }, [reportData, reportType])

  // If user doesn't have permission
  if (!canViewReports) {
    return (
      <div className="container mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-12 w-12 text-red-500 mx-auto mb-4"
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
          <h2 className="text-xl font-semibold text-red-700 mb-2">Access Denied</h2>
          <p className="text-red-600 mb-4">You don't have permission to view task reports.</p>
          <button onClick={handleBack} className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700">
            Go Back
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <button onClick={handleBack} className="text-blue-500 hover:text-blue-700 flex items-center mb-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z"
                clipRule="evenodd"
              />
            </svg>
            Back to Tasks
          </button>
          <h1 className="text-2xl font-bold text-gray-900">
            Task Reports {projectData ? `for ${projectData.name}` : ""}
          </h1>
        </div>
        <div className="flex space-x-2">
          <button
            onClick={() => navigate("/dashboard")}
            className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 flex items-center"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
              <path d="M2 10a8 8 0 018-8v8h8a8 8 0 11-16 0z" />
              <path d="M12 2.252A8.014 8.014 0 0117.748 8H12V2.252z" />
            </svg>
            Dashboard
          </button>
        </div>
      </div>

      {/* Report Controls */}
      <div className="bg-white rounded-lg shadow p-6 border border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <h2 className="text-lg font-medium mb-3 text-gray-900">Report Type</h2>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleReportTypeChange("status")}
                className={`px-4 py-2 rounded-md ${
                  reportType === "status" ? "bg-blue-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                Status Distribution
              </button>
              <button
                onClick={() => handleReportTypeChange("priority")}
                className={`px-4 py-2 rounded-md ${
                  reportType === "priority" ? "bg-blue-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                Priority Distribution
              </button>
              <button
                onClick={() => handleReportTypeChange("assignee")}
                className={`px-4 py-2 rounded-md ${
                  reportType === "assignee" ? "bg-blue-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                Assignee Distribution
              </button>
              <button
                onClick={() => handleReportTypeChange("completion")}
                className={`px-4 py-2 rounded-md ${
                  reportType === "completion" ? "bg-blue-500 text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                Completion Trend
              </button>
            </div>
          </div>

          <div>
            <h2 className="text-lg font-medium mb-3 text-gray-900">Date Range</h2>
            <div className="flex flex-wrap gap-2">
              {predefinedRanges.map((range) => (
                <button
                  key={range.label}
                  onClick={() => handleDateRangeChange(range.range)}
                  className={`px-4 py-2 rounded-md ${
                    dateRange.startDate === range.range.startDate && dateRange.endDate === range.range.endDate
                      ? "bg-blue-500 text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {range.label}
                </button>
              ))}
              <div className="flex items-center space-x-2">
                <input
                  type="date"
                  value={dateRange.startDate}
                  onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
                  className="px-3 py-2 border rounded-md bg-white border-gray-300 text-gray-900"
                />
                <span className="text-gray-900">to</span>
                <input
                  type="date"
                  value={dateRange.endDate}
                  onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
                  className="px-3 py-2 border rounded-md bg-white border-gray-300 text-gray-900"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Report Content */}
      <div className="bg-white rounded-lg shadow p-6 border border-gray-200">
        {isLoading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
          </div>
        ) : error ? (
          <div className="text-center py-12">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-12 w-12 text-red-500 mx-auto mb-4"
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
            <h3 className="text-lg font-medium text-red-700 mb-2">Error Loading Reports</h3>
            <p className="text-red-600 mb-4">{error}</p>
            <button onClick={handleRetry} className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700">
              Retry
            </button>
          </div>
        ) : !reportData || !tasksData?.results?.length ? (
          <div className="text-center py-12">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-12 w-12 text-gray-400 mx-auto mb-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
              />
            </svg>
            <h3 className="text-lg font-medium text-gray-500">No data available for the selected filters</h3>
            <p className="text-gray-500 mt-2">Try changing your filters or adding more tasks to see reports</p>
          </div>
        ) : (
          <div>
            <h2 className="text-xl font-semibold mb-6 text-gray-900">
              {reportType === "status"
                ? "Task Status Distribution"
                : reportType === "priority"
                  ? "Task Priority Distribution"
                  : reportType === "assignee"
                    ? "Task Distribution by Assignee"
                    : "Task Completion Trend"}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Chart */}
              <div className="h-80">
                {chartData && reportType === "completion" ? (
                  <Line
                    data={chartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: {
                          position: "top",
                          labels: {
                            color: "black",
                          },
                        },
                        title: {
                          display: true,
                          text: "Task Completion Trend",
                          color: "black",
                        },
                      },
                      scales: {
                        x: {
                          ticks: {
                            color: "black",
                          },
                          grid: {
                            color: "rgba(0, 0, 0, 0.1)",
                          },
                        },
                        y: {
                          ticks: {
                            color: "black",
                          },
                          grid: {
                            color: "rgba(0, 0, 0, 0.1)",
                          },
                        },
                      },
                    }}
                  />
                ) : chartData && (reportType === "status" || reportType === "priority" || reportType === "assignee") ? (
                  <div className="grid grid-cols-2 gap-4 h-full">
                    <div>
                      <Bar
                        data={chartData}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: {
                            legend: {
                              display: false,
                            },
                          },
                          scales: {
                            x: {
                              ticks: {
                                color: "black",
                              },
                              grid: {
                                color: "rgba(0, 0, 0, 0.1)",
                              },
                            },
                            y: {
                              ticks: {
                                color: "black",
                              },
                              grid: {
                                color: "rgba(0, 0, 0, 0.1)",
                              },
                            },
                          },
                        }}
                      />
                    </div>
                    <div>
                      <Pie
                        data={chartData}
                        options={{
                          responsive: true,
                          maintainAspectRatio: false,
                          plugins: {
                            legend: {
                              position: "right",
                              labels: {
                                color: "black",
                              },
                            },
                          },
                        }}
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Summary */}
              <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
                <h3 className="text-lg font-medium mb-4 text-gray-900">Summary</h3>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                      <p className="text-sm text-gray-500">Total Tasks</p>
                      <p className="text-2xl font-bold text-gray-900">{reportData.total_tasks || 0}</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                      <p className="text-sm text-gray-500">Completed Tasks</p>
                      <p className="text-2xl font-bold text-gray-900">{reportData.completed_tasks || 0}</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                      <p className="text-sm text-gray-500">Overdue Tasks</p>
                      <p className="text-2xl font-bold text-red-500">{reportData.overdue_tasks || 0}</p>
                    </div>
                    <div className="bg-white p-4 rounded-lg shadow-sm border border-gray-100">
                      <p className="text-sm text-gray-500">Completion Rate</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {reportData.completion_rate ? `${Math.round(reportData.completion_rate * 100)}%` : "0%"}
                      </p>
                    </div>
                  </div>

                  {reportType === "status" && reportData.status_distribution && (
                    <div>
                      <h4 className="font-medium mb-2 text-gray-900">Status Breakdown</h4>
                      <div className="space-y-2">
                        {reportData.status_distribution.map((item, index) => (
                          <div key={index} className="flex justify-between items-center">
                            <span className="text-gray-900">{item.status}</span>
                            <span className="font-medium text-gray-900">{item.count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {reportType === "priority" && reportData.priority_distribution && (
                    <div>
                      <h4 className="font-medium mb-2 text-gray-900">Priority Breakdown</h4>
                      <div className="space-y-2">
                        {reportData.priority_distribution.map((item, index) => (
                          <div key={index} className="flex justify-between items-center">
                            <span className="text-gray-900">{item.priority}</span>
                            <span className="font-medium text-gray-900">{item.count}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {reportType === "assignee" && reportData.assignee_distribution && (
                    <div>
                      <h4 className="font-medium mb-2 text-gray-900">Top Assignees</h4>
                      <div className="space-y-2">
                        {reportData.assignee_distribution
                          .sort((a, b) => b.count - a.count)
                          .slice(0, 5)
                          .map((item, index) => (
                            <div key={index} className="flex justify-between items-center">
                              <span className="text-gray-900">{item.assignee_name || "Unassigned"}</span>
                              <span className="font-medium text-gray-900">{item.count}</span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Export Options */}
      <div className="flex justify-end space-x-2">
        <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 flex items-center border border-gray-200">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
          Export CSV
        </button>
        <button className="px-4 py-2 bg-gray-100 text-gray-700 rounded hover:bg-gray-200 flex items-center border border-gray-200">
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

export default TaskReportPage
