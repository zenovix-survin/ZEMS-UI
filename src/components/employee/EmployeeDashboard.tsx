import { useState, useEffect } from 'react'
import type { User, LeaveResponseDto } from '../../types/index.ts'
import {
  AttendanceIcon,
  DashboardIcon,
  CalendarIcon,
  DirectoryIcon,
  LeavesIcon,
  ProfileIcon,
  LogOutIcon,
  BellIcon,
  KeyboardIcon,
} from '../common/Icons.tsx'
import { api, formatDate } from '../../services/api.ts'
import { EmployeeAttendance } from './EmployeeAttendance.tsx'
import { EmployeeAttendanceCalendar } from './EmployeeAttendanceCalendar.tsx'
import { EmployeeDirectory } from './EmployeeDirectory.tsx'
import { EmployeeLeaves } from './EmployeeLeaves.tsx'
import { EmployeeProfile } from './EmployeeProfile.tsx'
import { EmployeeTypingTest } from './EmployeeTypingTest.tsx'
import { EmployeeAppreciationWindow } from './EmployeeAppreciationWindow.tsx'

interface EmployeeDashboardProps {
  user: User
  onLogout: () => void
}

type EmployeeSection =
  | 'Employee Dashboard'
  | 'Employee Attendance'
  | 'Typing Test'
  | 'Employee Directory'
  | 'Leaves'
  | 'Profile'

export function EmployeeDashboard({ user, onLogout }: EmployeeDashboardProps) {
  const [profileName, setProfileName] = useState(user.fullName)
  const [activeSection, setActiveSection] = useState<EmployeeSection>('Employee Dashboard')
  const [notifiedCount, setNotifiedCount] = useState<number>(0)
  const [latestNotification, setLatestNotification] = useState<LeaveResponseDto | null>(null)
  const [dismissedBanner, setDismissedBanner] = useState(false)

  // Check for leaves notified to this employee
  useEffect(() => {
    let isMounted = true
    const checkNotifications = async () => {
      try {
        const requests = await api.getAllRequests().catch(() => [])
        const forMe = requests.filter(
          (r) => Number(r.notifyEmployeeId) === Number(user.id),
        )
        if (isMounted) {
          setNotifiedCount(forMe.length)
          if (forMe.length > 0 && !dismissedBanner) {
            setLatestNotification(forMe[0])
          }
        }
      } catch {
        // ignore
      }
    }

    void checkNotifications()

    return () => {
      isMounted = false
    }
  }, [user.id, dismissedBanner])


useEffect(() => {
  api.getMyProfile()
    .then((profile) => {
      if (profile.fullName?.trim()) {
        setProfileName(profile.fullName)
      }
    })
    .catch((error) => {
      console.error('Failed to load employee profile:', error)
    })
}, [])

  const navItems: { title: EmployeeSection; icon: typeof AttendanceIcon; desc: string }[] = [
    {
      title: 'Employee Dashboard',
      icon: DashboardIcon,
      desc: 'Daily logs & punch records',
    },
    {
      title: 'Employee Attendance',
      icon: CalendarIcon,
      desc: 'Monthly calendar & daily logs',
    },
    {
      title: 'Typing Test',
      icon: KeyboardIcon,
      desc: 'Speed test & certification',
    },
    {
      title: 'Employee Directory',
      icon: DirectoryIcon,
      desc: 'Colleagues & staff directory',
    },
    {
      title: 'Leaves',
      icon: LeavesIcon,
      desc: 'Leave balance & applications',
    },
    {
      title: 'Profile',
      icon: ProfileIcon,
      desc: 'Personal & work details',
    },
  ]

  const userInitials = user.fullName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="app employee-portal">
      {/* Left Navigation Sidebar */}
      <aside className="sidebar">
      <div className="sidebar-brand-image">
    <img
      src="/zenovix2.jpg"
      alt="Zenovix Logo"
      onError={(e) => {
        e.currentTarget.style.display = 'none'
      }}
    />
  </div>

  <div
    style={{
      textAlign: 'center',
      display: 'flex',
      flexDirection: 'column',
      marginBottom: '20px',
    }}
  >
    <strong style={{ fontSize: '20px', color: '#ffffff' }}>
      ZEMS
    </strong>
    <small style={{ fontSize: '11px', color: '#92a9c5' }}>
      Workforce & Attendance
    </small>
  </div>

  {/* Logged-in Employee Quick Card */}
  <div className="sidebar-user-card">
    <div className="user-avatar-small">
      {userInitials}
    </div>

    <div className="user-info-small">
      <strong>{profileName}</strong>
      <small>
        {user.employeeCode} • {user.designation || ''}
      </small>
    </div>
  </div>

        <nav className="nav-menu">
          {navItems.map((item) => {
            const IconComponent = item.icon
            const isActive = activeSection === item.title

            return (
              <button
                key={item.title}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => setActiveSection(item.title)}
              >
                <IconComponent size={18} />
                <div className="nav-item-content">
                  <span className="nav-item-title">{item.title}</span>
                </div>
                {item.title === 'Leaves' && notifiedCount > 0 && (
                  <span className="nav-item-badge" title={`${notifiedCount} colleague leave notification(s)`}>
                    {notifiedCount}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="sidebar-logout-btn" onClick={onLogout}>
            <LogOutIcon size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="main">
        <header className="topbar">
          <div>
            <div className="breadcrumb">
              Employee Portal / <span className="breadcrumb-current">{activeSection}</span>
            </div>
            <h1>{activeSection}</h1>
          </div>

          <div className="topbar-right">
            <div className="topbar-date">
              {new Date().toLocaleDateString('en-IN', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                timeZone: 'Asia/Kolkata',
              })}
            </div>
            <div className="topbar-user-badge">
              <span className="role-chip employee">Employee</span>
              <button
                type="button"
                className="secondary logout-top-btn"
                onClick={onLogout}
                title="Sign out of your account"
              >
                <LogOutIcon size={14} />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </header>

        <div className="content">
          {/* Employee Recognition & Appreciation Window (Visible across Employee Dashboard) */}
           {activeSection === 'Employee Dashboard' && (
    <EmployeeAppreciationWindow />
  )}

          {/* Notification Banner for Notified Leaves */}
          {latestNotification && !dismissedBanner && (
            <div className="notified-leave-banner">
              <div className="banner-left">
                <div className="banner-bell-icon">
                  <BellIcon size={18} />
                </div>
                <div>
                  <strong>Colleague Leave Notification:</strong>{' '}
                  <span>
                    <strong>{latestNotification.employeeName}</strong> ({latestNotification.employeeCode || 'Team'}) applied for{' '}
                    <strong>{latestNotification.leaveType}</strong> from {formatDate(latestNotification.fromDate)} to {formatDate(latestNotification.toDate)} ({latestNotification.daysCount} days).
                    Reason: "{latestNotification.reason}".
                  </span>
                </div>
              </div>
              <div className="banner-actions">
                <button
                  type="button"
                  className="primary"
                  style={{ padding: '4px 12px', fontSize: '12px' }}
                  onClick={() => {
                    setActiveSection('Leaves')
                    setDismissedBanner(true)
                  }}
                >
                  View Details
                </button>
                <button
                  type="button"
                  className="banner-dismiss-btn"
                  onClick={() => setDismissedBanner(true)}
                  title="Dismiss notification banner"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {activeSection === 'Employee Dashboard' && <EmployeeAttendance user={user} />}
          {activeSection === 'Employee Attendance' && <EmployeeAttendanceCalendar user={user} />}
          {activeSection === 'Typing Test' && <EmployeeTypingTest user={user} />}
          {activeSection === 'Employee Directory' && <EmployeeDirectory />}
          {activeSection === 'Leaves' && <EmployeeLeaves user={user} />}
          {activeSection === 'Profile' && <EmployeeProfile user={user} />}
        </div>
      </main>
    </div>
  )
}
