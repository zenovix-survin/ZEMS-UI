import { useState } from 'react'
import type { User } from '../../types/index.ts'
import { api } from '../../services/api.ts'
import { KeyIcon, MailIcon } from '../common/Icons.tsx'

interface LoginProps {
  onLoginSuccess: (user: User) => void
}

export function Login({ onLoginSuccess }: LoginProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    const cleanUsername = username.trim()
    if (!cleanUsername) {
      setError('Please enter your username, email, or employee code.')
      return
    }
    if (!password) {
      setError('Please enter your password.')
      return
    }

    setLoading(true)

    try {
      // Calls POST /api/Auth/login with { username, password }
      // If credentials are wrong or backend returns an error (400, 401, etc.),
      // api.login throws an error and NEVER proceeds to dashboard.
      const authenticatedUser = await api.login(cleanUsername, password)

      // Store authenticated session
      localStorage.setItem('zenovix_auth_user', JSON.stringify(authenticatedUser))

      // Navigate to individual dashboard on the basis of credentials role
      onLoginSuccess(authenticatedUser)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Invalid credentials. Please verify your username and password.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-container">
        {/* Brand Header */}
        <div className="login-header">
          <div className="login-brand">
            <img
              src="/zenovix2.jpg"
              alt="Zenovix Logo"
              className="login-logo"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
            />
            <div>
              <h2>Zenovix Biometric</h2>
              <span>Attendance & Workforce Portal</span>
            </div>
          </div>
          <p className="login-subheading">
            Sign in with your credentials to access your individual dashboard.
          </p>
        </div>

        {/* Uniform Login Form */}
        <form onSubmit={handleSubmit} className="login-form">
          {error && (
            <div className="alert error">
              <span>{error}</span>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="login-username">Username / Employee Code</label>
            <div className="input-with-icon">
              <MailIcon size={18} className="input-icon" />
              <input
                id="login-username"
                type="text"
                placeholder="Enter your employee code (e.g. emp1) or email"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <div className="input-with-icon">
              <KeyIcon size={18} className="input-icon" />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="toggle-password-btn"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex={-1}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" className="login-submit-btn" disabled={loading}>
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  )
}
