"use client"

import React, { useState, useEffect, createContext, useContext } from "react"
import { Link, useLocation } from "react-router-dom"
import { Sidebar, Menu, MenuItem } from "@hepter/react-pro-sidebar"
import { Layout, Users, Briefcase, List, BarChart, Lock, Target, Calendar, LogOut, Moon, Sun, Menu as MenuIcon, ChevronLeft, ChevronRight } from "lucide-react"
import { DASHBOARD_SIDEBAR_LINKS } from "../../shared/constants/navigation"
import nexusLogo from "../../assets/nexus_logo.svg"

// Create context for sidebar state
const SidebarContext = createContext()

export const useSidebarContext = () => useContext(SidebarContext)

const SidebarComponent = () => {
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem("sidebarCollapsed")
    return saved ? JSON.parse(saved) : false
  })
  const [isDarkMode, setIsDarkMode] = useState(localStorage.getItem("theme") === "dark")
  const { pathname } = useLocation()
  const userRole = localStorage.getItem("user") ? JSON.parse(localStorage.getItem("user")).role : "User"

  useEffect(() => {
    localStorage.setItem("sidebarCollapsed", JSON.stringify(collapsed))
    // Dispatch custom event for Layout component
    window.dispatchEvent(new CustomEvent('sidebarCollapsed', { detail: collapsed }))
  }, [collapsed])

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark")
      localStorage.setItem("theme", "dark")
    } else {
      document.documentElement.classList.remove("dark")
      localStorage.setItem("theme", "light")
    }
  }, [isDarkMode])

  const toggleDarkMode = () => {
    setIsDarkMode(!isDarkMode)
  }

  // Filter links based on user role
  const visibleLinks = DASHBOARD_SIDEBAR_LINKS.filter((link) => {
    if (link.key === "users" || link.key === "login-attempts") {
      return userRole === "SuperAdmin"
    }
    if (link.key === "projects") {
      return userRole === "SuperAdmin" || userRole === "Admin"
    }
    return true
  })

  // Icon mapping
  const iconMap = {
    dashboard: Layout,
    users: Users,
    projects: Briefcase,
    tasks: List,
    epics: Target,
    sprints: Calendar,
    'task-reports': BarChart,
    'login-attempts': Lock,
  }

  // Clean minimal color scheme
  const bgColor = isDarkMode ? 'rgb(23, 23, 23)' : '#FFFFFF' // Sidebar background - clean white
  const borderColor = isDarkMode ? 'rgb(38, 38, 38)' : '#E0E0E0'
  const textColor = isDarkMode ? 'rgb(222, 226, 230)' : '#212529' // Primary text - dark gray
  const secondaryText = isDarkMode ? 'rgb(181, 192, 203)' : '#6C757D' // Secondary text - medium gray
  const hoverBg = isDarkMode ? 'rgb(38, 38, 38)' : '#F9B21D' // Gentle yellow hover
  const activeBg = isDarkMode ? 'rgb(38, 38, 38)' : 'rgba(228, 37, 39, 0.1)' // Light red for active
  const activeText = isDarkMode ? '#E42527' : '#E42527' // Vibrant red accent
  const activeBorder = isDarkMode ? '#E42527' : '#E42527' // Vibrant red accent

  return (
    <SidebarContext.Provider value={{ collapsed, setCollapsed }}>
      <Sidebar
        collapsed={collapsed}
        width="240px"
        collapsedWidth="56px"
        backgroundColor={bgColor}
        transitionDuration={200}
        breakPoint="md"
        rootStyles={{
          borderRight: `1px solid ${borderColor}`,
          position: 'fixed',
          left: 0,
          top: 0,
          height: '100vh',
          zIndex: 1000,
          boxShadow: isDarkMode ? 'none' : '0 0 0 1px rgba(0, 0, 0, 0.05)',
        }}
      >
        {/* Header - Jira Style */}
        <div
          style={{
            padding: collapsed ? '12px' : '12px 16px',
            borderBottom: `1px solid ${borderColor}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: collapsed ? 'center' : 'space-between',
            minHeight: '56px',
            position: 'relative',
          }}
        >
          {!collapsed ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px', // Slightly larger to fit logo better if needed, or keep 28
                    flexShrink: 0,
                  }}
                >
                  <img src={nexusLogo} alt="Nexus" style={{ width: '100%', height: '100%', borderRadius: '6px' }} />
                </div>
                <span
                  style={{
                    fontSize: '16px',
                    fontWeight: 600,
                    color: textColor,
                    letterSpacing: '-0.01em',
                  }}
                >
                  Nexus
                </span>
              </div>
              <button
                onClick={() => setCollapsed(!collapsed)}
                style={{
                  padding: '4px',
                  borderRadius: '4px',
                  border: 'none',
                  backgroundColor: 'transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: isDarkMode ? 'rgb(138, 145, 158)' : 'rgb(107, 119, 140)',
                  transition: 'all 0.15s ease',
                  width: '24px',
                  height: '24px',
                  flexShrink: 0,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = hoverBg
                  e.currentTarget.style.color = isDarkMode ? 'rgb(222, 226, 230)' : 'rgb(23, 43, 77)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent'
                  e.currentTarget.style.color = isDarkMode ? 'rgb(138, 145, 158)' : 'rgb(107, 119, 140)'
                }}
                aria-label="Collapse sidebar"
              >
                <ChevronLeft size={16} />
              </button>
            </>
          ) : (
            <div
              style={{
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                transition: 'transform 0.15s ease',
              }}
              onClick={() => setCollapsed(!collapsed)}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'scale(1.05)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'scale(1)'
              }}
            >
              <img src={nexusLogo} alt="Nexus" style={{ width: '100%', height: '100%', borderRadius: '6px' }} />
            </div>
          )}
        </div>

        {/* Navigation Menu - Jira Style */}
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: collapsed ? '8px 0' : '8px 4px' }}>
          <Menu
            menuItemStyles={{
              button: ({ level, active, collapsed: menuCollapsed }) => {
                if (level === 0) {
                  return {
                    color: active 
                      ? activeText
                      : (isDarkMode ? 'rgb(181, 192, 203)' : secondaryText),
                    backgroundColor: active 
                      ? activeBg
                      : 'transparent',
                    fontWeight: active ? 600 : 400,
                    fontSize: '14px',
                    padding: menuCollapsed ? '8px' : '8px 12px',
                    margin: menuCollapsed ? '2px 0' : '2px 4px',
                    borderRadius: '4px',
                    justifyContent: menuCollapsed ? 'center' : 'flex-start',
                    display: 'flex',
                    alignItems: 'center',
                    minHeight: '36px',
                    position: 'relative',
                    transition: 'all 0.15s ease',
                    borderLeft: active ? `3px solid ${activeBorder}` : '3px solid transparent',
                    '&:hover': {
                      backgroundColor: hoverBg,
                      color: isDarkMode ? 'rgb(222, 226, 230)' : textColor,
                    },
                  }
                }
              },
              icon: ({ collapsed: menuCollapsed, active }) => ({
                minWidth: '20px',
                width: '20px',
                height: '20px',
                display: 'flex !important',
                alignItems: 'center !important',
                justifyContent: 'center !important',
                marginRight: menuCollapsed ? '0' : '10px',
                flexShrink: 0,
                color: active ? activeText : 'inherit',
              }),
            }}
          >
            {visibleLinks.map((item) => {
              const IconComponent = iconMap[item.key] || Layout
              const isActive = pathname === item.path

              return (
                <MenuItem
                  key={item.key}
                  icon={<IconComponent size={18} strokeWidth={2.2} />}
                  active={isActive}
                  component={<Link to={item.path} />}
                >
                  {item.label}
                </MenuItem>
              )
            })}
          </Menu>
        </div>

        {/* Footer Actions - Jira Style */}
        <div
          style={{
            padding: collapsed ? '8px' : '8px 4px',
            borderTop: `1px solid ${borderColor}`,
            position: 'relative',
          }}
        >
          <Menu
            menuItemStyles={{
              button: ({ collapsed: menuCollapsed }) => ({
                color: isDarkMode ? 'rgb(181, 192, 203)' : secondaryText,
                fontWeight: 400,
                fontSize: '14px',
                padding: menuCollapsed ? '8px' : '8px 12px',
                margin: menuCollapsed ? '2px 0' : '2px 4px',
                borderRadius: '4px',
                justifyContent: menuCollapsed ? 'center' : 'flex-start',
                display: 'flex',
                alignItems: 'center',
                minHeight: '36px',
                width: '100%',
                transition: 'all 0.15s ease',
                '&:hover': {
                  backgroundColor: hoverBg,
                  color: isDarkMode ? 'rgb(222, 226, 230)' : textColor,
                },
              }),
              icon: ({ collapsed: menuCollapsed }) => ({
                minWidth: '20px',
                width: '20px',
                height: '20px',
                display: 'flex !important',
                alignItems: 'center !important',
                justifyContent: 'center !important',
                marginRight: menuCollapsed ? '0' : '10px',
                flexShrink: 0,
              }),
            }}
          >
            <MenuItem
              icon={isDarkMode ? <Sun size={18} strokeWidth={2.2} /> : <Moon size={18} strokeWidth={2.2} />}
              onClick={toggleDarkMode}
            >
              {isDarkMode ? "Light Mode" : "Dark Mode"}
            </MenuItem>
            <MenuItem
              icon={<LogOut size={18} strokeWidth={2.2} />}
              component={<Link to="/login" />}
              rootStyles={{
                '& .ps-menu-button': {
                  color: '#E42527 !important',
                },
                '& .ps-menu-icon svg': {
                  color: '#E42527 !important',
                  stroke: '#E42527 !important',
                },
                '&:hover .ps-menu-button': {
                  backgroundColor: isDarkMode ? 'rgba(228, 37, 39, 0.15)' : 'rgba(228, 37, 39, 0.08)',
                  color: '#E42527 !important',
                },
                '&:hover .ps-menu-icon svg': {
                  color: '#E42527 !important',
                  stroke: '#E42527 !important',
                },
              }}
            >
              Logout
            </MenuItem>
          </Menu>
        </div>
      </Sidebar>
    </SidebarContext.Provider>
  )
}

export default SidebarComponent
