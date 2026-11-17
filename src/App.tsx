import { useEffect, useState } from 'react'
import type { User } from './types/index.ts'
import { Login } from './components/auth/Login.tsx'
import { AdminDashboard } from './components/admin/AdminDashboard.tsx'
import { EmployeeDashboard } from './components/employee/EmployeeDashboard.tsx'
import { clearToken } from './services/api.ts'
import './App.css'

export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [initialLoading, setInitialLoading] = useState(true)

  useEffect(() => {
    // Check if user session is saved in localStorage
    try {
      const savedUser = localStorage.getItem('zenovix_auth_user')
      if (savedUser) {
        const parsed = JSON.parse(savedUser) as User
        if (parsed && parsed.role) {
          setUser(parsed)
        }
      }
    } catch {
      // Ignore parse error
    } finally {
      setInitialLoading(false)
    }
  }, [])

  const handleLoginSuccess = (authenticatedUser: User) => {
    setUser(authenticatedUser)
  }

  const handleLogout = () => {
    localStorage.removeItem('zenovix_auth_user')
    clearToken()
    setUser(null)
  }

  if (initialLoading) {
    return (
      <div className="app-loader">
        <div className="spinner" />
        <p>Loading Biometric Portal...</p>
      </div>
    )
  }

  if (!user) {
    return <Login onLoginSuccess={handleLoginSuccess} />
  }

  if (user.role === 'admin') {
    return <AdminDashboard user={user} onLogout={handleLogout} />
  }

  return <EmployeeDashboard user={user} onLogout={handleLogout} />
}
