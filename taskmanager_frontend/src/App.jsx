import { Suspense, lazy } from "react"
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom"
import { ToastContainer } from "react-toastify"
import "react-toastify/dist/ReactToastify.css"
import { isAuthenticated, hasRole } from "./shared/utils/auth"
import { LoadingSpinner } from "./shared/components"

// Layout (eagerly loaded as it's always needed)
import { Layout } from "./shared/layout"

// Lazy load auth pages
const Login = lazy(() => import("./pages/Login"))
const Register = lazy(() => import("./pages/Register"))
const PasswordResetRequest = lazy(() => import("./pages/PasswordResetRequest"))
const PasswordResetConfirm = lazy(() => import("./pages/PasswordResetConfirm"))
const EmailVerification = lazy(() => import("./pages/EmailVerification"))
const ResendVerification = lazy(() => import("./pages/ResendVerification"))
const PasswordResetRedirect = lazy(() => import("./pages/PasswordResetRedirect"))
const UnauthorizedPage = lazy(() => import("./pages/UnauthorizedPage"))

// Lazy load app pages
const DashboardPage = lazy(() => import("./pages/DashboardPage"))
const ProjectsPage = lazy(() => import("./pages/ProjectsPage"))
const KanbanTaskPage = lazy(() => import("./pages/KanbanTaskPage"))
const TaskReportPage = lazy(() => import("./pages/TaskReportPage"))
const UserManagementPage = lazy(() => import("./pages/UserManagementPage"))
const LoginAttemptsPage = lazy(() => import("./pages/LoginAttemptsPage"))
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"))
const EpicsPage = lazy(() => import("./pages/EpicsPage"))
const SprintsPage = lazy(() => import("./pages/SprintsPage"))

// Loading fallback component
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-screen">
    <LoadingSpinner size="lg" />
  </div>
)

// Protected Route Component
const ProtectedRoute = ({ children, requiredRole = null }) => {
  if (!isAuthenticated()) {
    return <Navigate to="/login" replace />
  }

  if (requiredRole && !hasRole(requiredRole)) {
    return <Navigate to="/unauthorized" replace />
  }

  return children
}

const App = () => {
  return (
    <Router>
      <ToastContainer position="top-right" autoClose={3000} />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Public Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/password-reset" element={<PasswordResetRequest />} />
          <Route path="/password-reset-confirm/:uidb64/:token" element={<PasswordResetConfirm />} />
          <Route path="/verify-email/:uidb64/:token" element={<EmailVerification />} />
          <Route path="/resend-verification" element={<ResendVerification />} />
          <Route path="/reset-password" element={<PasswordResetRedirect />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Special route to handle malformed password reset URLs */}
          <Route path="/verify-email" element={<PasswordResetRedirect />} />

          {/* Protected App Routes */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="projects/:projectId/tasks" element={<KanbanTaskPage />} />
            <Route path="tasks" element={<KanbanTaskPage />} />
            <Route path="task-reports" element={<TaskReportPage />} />
            <Route path="projects/:projectId/reports" element={<TaskReportPage />} />
            <Route path="epics" element={<EpicsPage />} />
            <Route path="sprints" element={<SprintsPage />} />

            {/* Admin Routes */}
            <Route
              path="users"
              element={
                <ProtectedRoute requiredRole="SuperAdmin">
                  <UserManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="login-attempts"
              element={
                <ProtectedRoute requiredRole="SuperAdmin">
                  <LoginAttemptsPage />
                </ProtectedRoute>
              }
            />
          </Route>

          {/* Not Found Route */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </Router>
  )
}

export default App
