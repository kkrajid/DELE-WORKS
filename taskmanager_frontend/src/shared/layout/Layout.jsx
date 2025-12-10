import { Outlet, Navigate } from "react-router-dom"
import { useState, useEffect } from "react"
// eslint-disable-next-line no-unused-vars
import { motion } from "framer-motion"
import Sidebar from "./Sidebar"
import Header from "./Header"
import { isAuthenticated as checkAuth } from "../utils/auth"

const Layout = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(() => checkAuth())
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem("sidebarCollapsed")
    return saved ? JSON.parse(saved) : false
  })

  // Check authentication status periodically
  useEffect(() => {
    const checkAuthStatus = () => {
      setIsAuthenticated(checkAuth())
    }
    
    // Check immediately
    checkAuthStatus()
    
    // Check every 30 seconds to catch expired tokens
    const interval = setInterval(checkAuthStatus, 30000)
    
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    // Listen for custom event from Sidebar component
    const handleSidebarChange = (event) => {
      setCollapsed(event.detail)
    }

    window.addEventListener('sidebarCollapsed', handleSidebarChange)
    
    // Also check localStorage on mount and periodically (fallback)
    const checkLocalStorage = () => {
      const saved = localStorage.getItem("sidebarCollapsed")
      if (saved) {
        const newCollapsed = JSON.parse(saved)
        if (newCollapsed !== collapsed) {
          setCollapsed(newCollapsed)
        }
      }
    }

    checkLocalStorage()
    const interval = setInterval(checkLocalStorage, 200)

    return () => {
      window.removeEventListener('sidebarCollapsed', handleSidebarChange)
      clearInterval(interval)
    }
  }, [collapsed])

  if (!isAuthenticated) {
    return <Navigate to="/login" />
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden" style={{ backgroundColor: '#F9FAFB' }}>
      <Sidebar />
      <motion.div
        className="flex flex-col flex-1 min-w-0"
        animate={{
          marginLeft: collapsed ? 56 : 240,
        }}
        transition={{
          type: "spring",
          stiffness: 300,
          damping: 30,
        }}
        style={{
          width: `calc(100% - ${collapsed ? 56 : 240}px)`,
        }}
      >
        <Header />
        <div className="flex-1 min-h-0 overflow-auto" style={{ backgroundColor: '#F9FAFB' }}>
          <Outlet />
        </div>
      </motion.div>
    </div>
  )
}

export default Layout
