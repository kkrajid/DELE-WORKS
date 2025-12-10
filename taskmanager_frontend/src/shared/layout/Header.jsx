"use client"

import { Fragment } from "react"
import { Menu, Transition } from "@headlessui/react"
import { Search, Bell, User, Settings, LogOut } from "lucide-react"
import { useNavigate } from "react-router-dom"
import classNames from "classnames"
import { authService } from "../../services/api"

const Header = () => {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem("user") || "{}")

  const handleLogout = async () => {
    await authService.logout()
    navigate("/login")
  }

  return (
    <div className="h-16 px-6 flex items-center justify-between shadow-sm relative" style={{ backgroundColor: '#FFFFFF', borderBottom: '1px solid #E0E0E0', zIndex: 50 }}>
      <div className="relative flex-1 max-w-xl">
        <Search className="absolute top-1/2 left-3 -translate-y-1/2 h-5 w-5" style={{ color: '#6C757D' }} />
        <input
          type="text"
          placeholder="Search users, projects..."
          className="text-sm focus:outline-none w-full h-10 pl-11 pr-4 rounded-lg border transition-all"
          style={{
            backgroundColor: '#FAFAFA',
            color: '#212529',
            borderColor: '#E0E0E0',
          }}
          onFocus={(e) => {
            e.target.style.borderColor = '#E42527';
            e.target.style.boxShadow = '0 0 0 2px rgba(228, 37, 39, 0.2)';
          }}
          onBlur={(e) => {
            e.target.style.borderColor = '#E0E0E0';
            e.target.style.boxShadow = 'none';
          }}
        />
      </div>
      <div className="flex items-center gap-3">
        <button 
          className="p-2 rounded-lg transition-colors relative"
          style={{ color: '#6C757D' }}
          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F9B21D'}
          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
        >
          <Bell className="h-5 w-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full border-2" style={{ backgroundColor: '#E42527', borderColor: '#FFFFFF' }}></span>
        </button>
        <Menu as="div" className="relative">
          <Menu.Button 
            className="group flex items-center gap-2 rounded-lg p-1.5 transition-colors"
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#F9B21D'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            <div className="h-9 w-9 rounded-full border-2 shadow-sm flex items-center justify-center text-white font-semibold text-sm" style={{ background: 'linear-gradient(135deg, #E42527 0%, #F9B21D 100%)', borderColor: '#E0E0E0' }}>
              {user.username?.charAt(0)?.toUpperCase() || "U"}
            </div>
          </Menu.Button>
          <Transition
            as={Fragment}
            enter="transition ease-out duration-100"
            enterFrom="transform opacity-0 scale-95"
            enterTo="transform opacity-100 scale-100"
            leave="transition ease-in duration-75"
            leaveFrom="transform opacity-100 scale-100"
            leaveTo="transform opacity-0 scale-95"
          >
            <Menu.Items className="origin-top-right z-20 absolute right-0 mt-2 w-56 rounded-lg shadow-xl focus:outline-none p-2" style={{ backgroundColor: '#FFFFFF', border: '1px solid #E0E0E0' }}>
              <div className="px-3 py-2.5 text-sm font-medium mb-1" style={{ color: '#6C757D', borderBottom: '1px solid #E0E0E0' }}>
                {user.email || "user@example.com"}
              </div>
              <Menu.Item>
                {({ active }) => (
                  <button
                    onClick={() => navigate("/profile")}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors"
                    style={{
                      backgroundColor: active ? '#F9B21D' : 'transparent',
                      color: '#212529',
                    }}
                  >
                    <User className="h-5 w-5" style={{ color: '#6C757D' }} />
                    Your Profile
                  </button>
                )}
              </Menu.Item>
              <Menu.Item>
                {({ active }) => (
                  <button
                    onClick={() => navigate("/settings")}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors"
                    style={{
                      backgroundColor: active ? '#F9B21D' : 'transparent',
                      color: '#212529',
                    }}
                  >
                    <Settings className="h-5 w-5" style={{ color: '#6C757D' }} />
                    Settings
                  </button>
                )}
              </Menu.Item>
              <div className="my-2" style={{ borderTop: '1px solid #E0E0E0' }}></div>
              <Menu.Item>
                {({ active }) => (
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors"
                    style={{
                      backgroundColor: active ? 'rgba(228, 37, 39, 0.1)' : 'transparent',
                      color: '#E42527',
                    }}
                  >
                    <LogOut className="h-5 w-5" />
                    Sign out
                  </button>
                )}
              </Menu.Item>
            </Menu.Items>
          </Transition>
        </Menu>
      </div>
    </div>
  )
}

export default Header
