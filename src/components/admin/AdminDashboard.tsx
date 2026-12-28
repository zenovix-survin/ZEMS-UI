import { useEffect, useState } from 'react'
import type { Employee, Attendance, Punch, Shift, User } from '../../types/index.ts'
import {
  api,
  today,
} from '../../services/api.ts'
import {
  DashboardIcon,
  DirectoryIcon,
  AttendanceIcon,
  PunchIcon,
  LeavesIcon,
  CalendarIcon,
  LogOutIcon,
  DocumentIcon,
  CorrectionIcon,
  KeyboardIcon,
  AwardIcon,
} from '../common/Icons.tsx'
import { DashboardPage } from '../../Pages/Dashboard.tsx'
import { EmployeesPage } from '../../Pages/Employees.tsx'
import { DailyAttendancePage } from '../../Pages/DailyAttendance.tsx'
import { PunchLogsPage } from '../../Pages/PunchLogs.tsx'
import { AdminLeaveManagement } from './AdminLeaveManagement.tsx'
import { AdminHolidays } from './AdminHolidays.tsx'
import { AdminDocumentManagement } from './AdminDocumentManagement.tsx'
import { AdminAttendanceCorrection } from './AdminAttendanceCorrection.tsx'
import { AdminTypingLogs } from './AdminTypingLogs.tsx'
import { AdminRecognitionManagement } from './AdminRecognitionManagement.tsx'
import { LiveMonitoringPage } from '../../Pages/LiveMonitoringPage.tsx'
import { ScreenshotsPage } from '../../Pages/ScreenshotsPage.tsx'
import { ActivityTimelinePage } from '../../Pages/ActivityTimelinePage.tsx'
import { ProductivityDashboardPage } from '../../Pages/ProductivityDashboardPage.tsx'
import { ProductivityRulesPage } from '../../Pages/ProductivityRulesPage.tsx'
import { DevicesConfigPage } from '../../Pages/DevicesConfigPage.tsx'

interface AdminDashboardProps {
  user: User
  onLogout: () => void
}

export type AdminPage =
  | 'Dashboard'
  | 'Employees'
  | 'Daily Attendance'
  | 'Punch Logs'
  | 'Punch Corrections'
  | 'Leave Management'
  | 'Holidays'
  | 'Document Requests'
  | 'Typing Logs'
  | 'Employee Recognition'
  | 'Live Monitoring'
  | 'Screenshots'
  | 'Activity & Timeline'
  | 'Productivity Analytics'
  | 'Productivity Rules'
  | 'Devices & Config'

export function AdminDashboard({ user: _user, onLogout }: AdminDashboardProps) {
  const [page, setPage] = useState<AdminPage>('Dashboard')
  const [pendingLeavesCount, setPendingLeavesCount] = useState(0)
  const [pendingCorrectionsCount, setPendingCorrectionsCount] = useState(0)
  const [celebrationBadgeCount, setCelebrationBadgeCount] = useState(0)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [shifts, setShifts] = useState<Shift[]>([])
  const [attendance, setAttendance] = useState<Attendance[]>([])
  const [punches, setPunches] = useState<Punch[]>([])
  const [selectedEmployee, setSelectedEmployee] = useState('')
  const [from, setFrom] = useState(today())
  const [to, setTo] = useState(today())
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function loadEmployees() {
    try {
      const [empList, shiftList] = await Promise.all([
        api.getEmployees(),
        api.getShifts(),
      ])
      setEmployees(empList)
      setShifts(shiftList)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load employees')
    }
  }

  async function loadAttendance() {
    setLoading(true)
    setError('')
    try {
      const result = await api.getAttendance(from, to, currentPage, 20)
      setAttendance(result.items)
      setTotalPages(result.totalPages)
      setTotalCount(result.totalCount)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load attendance')
    } finally {
      setLoading(false)
    }
  }

  async function loadPunches(employeeId: string) {
    setSelectedEmployee(employeeId)
    setError('')
    setPunches([])
    if (!employeeId) return

    try {
      setPunches(await api.getPunches(Number(employeeId)))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load punch logs')
    }
  }


const [currentTime, setCurrentTime] = useState(new Date())
useEffect(() => {
  const timer = window.setInterval(() => {
    setCurrentTime(new Date())
  }, 1000)
  return () => window.clearInterval(timer)
}, [])

  useEffect(() => {
    void loadEmployees()
    void api
      .getAllRequests('Pending')
      .then((res) => {
        setPendingLeavesCount(res.length)
      })
      .catch(() => {})
    void api
      .getAttendanceCorrections('Pending')
      .then((res) => {
        setPendingCorrectionsCount(res.length)
      })
      .catch(() => {})
    void Promise.all([
      api.getAdminNotifications(7).catch(() => []),
      api.getFeedbacks().catch(() => []),
    ]).then(([notifs, fbs]) => {
      const unreviewed = (fbs || []).filter((f) => f.status === 'New').length
      setCelebrationBadgeCount((notifs || []).length + unreviewed)
    }).catch(() => {})
  }, [])

  useEffect(() => {
    if (page === 'Dashboard' || page === 'Daily Attendance') {
      void loadAttendance()
    }
  }, [page, from, to, currentPage])

  return (
    <div className="layout">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
      <div className="brand">
      <div className="brand-logo">
     <img
      src="/zenovix-logo.png"
      alt="Zenovix Logo"
      onError={(e) => {
        e.currentTarget.style.display = 'none'
      }}
     />
      <div className="user-avatar-sml">
  <img src="/zenovix2.jpg" alt="Admin Profile" />
</div>
<br></br>
<div style={{ textAlign: 'center' }}>
     <strong>ZEM</strong>
     <small>Workforce & Attendance</small>
      </div>
      </div>
     </div>

        <div className="sidebar-user-card">
          {/* <div className="user-avatar-small" style={{ background: '#3b82f6' }}>
            A
          </div> */}
          <div className="user-info-small">
            <strong>System Admin</strong>
          </div>
        </div>

        <div className="nav-label">ADMIN WORKSPACE</div>
        <nav className="nav-menu">
          {(
            [
              'Dashboard',
              'Employees',
              'Daily Attendance',
              'Punch Logs',
              'Punch Corrections',
              'Leave Management',
              'Holidays',
              'Document Requests',
              'Typing Logs',
              'Employee Recognition',
            ] as AdminPage[]
          ).map((item) => (
            <button
              key={item}
              type="button"
              className={`nav-item ${page === item ? 'active' : ''}`}
              onClick={() => {
                setPage(item)
                setError('')
                setSuccess('')
              }}
            >
              {item === 'Dashboard' && <DashboardIcon size={18} />}
              {item === 'Employees' && <DirectoryIcon size={18} />}
              {item === 'Daily Attendance' && <AttendanceIcon size={18} />}
              {item === 'Punch Logs' && <PunchIcon size={18} />}
              {item === 'Punch Corrections' && <CorrectionIcon size={18} />}
              {item === 'Leave Management' && <LeavesIcon size={18} />}
              {item === 'Holidays' && <CalendarIcon size={18} />}
              {item === 'Document Requests' && <DocumentIcon size={18} />}
              {item === 'Typing Logs' && <KeyboardIcon size={18} />}
              {item === 'Employee Recognition' && <AwardIcon size={18} />}
              <span style={{ flex: 1, textAlign: 'left' }}>{item}</span>
              {item === 'Punch Corrections' && pendingCorrectionsCount > 0 && (
                <span
                  className="nav-item-badge"
                  style={{ background: '#7c3aed' }}
                  title={`${pendingCorrectionsCount} pending punch correction request(s)`}
                >
                  {pendingCorrectionsCount}
                </span>
              )}
              {item === 'Leave Management' && pendingLeavesCount > 0 && (
                <span
                  className="nav-item-badge"
                  title={`${pendingLeavesCount} pending leave request(s)`}
                >
                  {pendingLeavesCount}
                </span>
              )}
              {item === 'Employee Recognition' && celebrationBadgeCount > 0 && (
                <span
                  className="nav-item-badge"
                  style={{ background: '#d97706' }}
                  title={`${celebrationBadgeCount} upcoming milestone(s) or new feedback`}
                >
                  {celebrationBadgeCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="nav-label" style={{ marginTop: '0.75rem' }}>MONITORING</div>
        <nav className="nav-menu">
          {(
            [
              'Live Monitoring',
              'Screenshots',
              'Activity & Timeline',
              'Productivity Analytics',
              'Productivity Rules',
              'Devices & Config',
            ] as AdminPage[]
          ).map((item) => (
            <button
              key={item}
              type="button"
              className={`nav-item ${page === item ? 'active' : ''}`}
              onClick={() => {
                setPage(item)
                setError('')
                setSuccess('')
              }}
            >
              <span style={{ flex: 1, textAlign: 'left' }}>{item}</span>
            </button>
          ))}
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
    


<header className="topbar-with-illustration">

  <div className="topbar-heading">

    <div className="zems-hero-breadcrumb">
      Admin Portal 
    </div>

    <h1>{page}</h1>

    <p className="zems-hero-description">
      Welcome back, Administrator! Here's your workforce overview.
    </p>

  </div>

  <div className="topbar-right">

    <div className="zems-hero-date">
      {new Date().toLocaleDateString('en-IN', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata'
      })}
    </div>

    <div className="zems-hero-time">
      {currentTime.toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
        timeZone: 'Asia/Kolkata'
      })}
    </div>

  </div>

</header>




        <div className="content">
          {error && (
            <div className="alert error">
              <strong>Request failed</strong>
              <p>{error}</p>
              <button onClick={() => setError('')}>Dismiss</button>
            </div>
          )}

          {success && (
            <div className="alert success">
              {success}
              <button onClick={() => setSuccess('')}>Dismiss</button>
            </div>
          )}

          {/* PAGE: Dashboard Overview */}
          {page === 'Dashboard' && (
            <DashboardPage
              employees={employees}
              attendance={attendance}
              totalCount={totalCount}
              pendingLeavesCount={pendingLeavesCount}
              pendingCorrectionsCount={pendingCorrectionsCount}
              onNavigate={(dest) => setPage(dest as AdminPage)}
              onRefreshAttendance={loadAttendance}
            />
          )}

          {/* PAGE: Employees Management */}
          {page === 'Employees' && (
            <EmployeesPage
              employees={employees}
              shifts={shifts}
              onRefresh={loadEmployees}
            />
          )}

          {/* PAGE: Daily Attendance */}
          {page === 'Daily Attendance' && (
            <DailyAttendancePage
              attendance={attendance}
              loading={loading}
              totalCount={totalCount}
              from={from}
              to={to}
              currentPage={currentPage}
              totalPages={totalPages}
              setFrom={setFrom}
              setTo={setTo}
              setCurrentPage={setCurrentPage}
              onRefresh={loadAttendance}
            />
          )}

          {/* PAGE: Punch Logs */}
          {page === 'Punch Logs' && (
            <PunchLogsPage
              employees={employees}
              selectedEmployee={selectedEmployee}
              punches={punches}
              onSelectEmployee={(empId) => void loadPunches(empId)}
            />
          )}

          {/* PAGE: Punch Corrections */}
          {page === 'Punch Corrections' && (
            <AdminAttendanceCorrection
              employees={employees}
              onPendingCountChanged={setPendingCorrectionsCount}
            />
          )}

          {/* PAGE: Leave Management */}
          {page === 'Leave Management' && (
            <AdminLeaveManagement
              currentUser={_user}
              employees={employees}
              onRequestCountChanged={setPendingLeavesCount}
            />
          )}

          {/* PAGE: Holidays */}
          {page === 'Holidays' && <AdminHolidays />}

          {/* PAGE: Document Requests & Compliance */}
          {page === 'Document Requests' && (
            <AdminDocumentManagement employees={employees} />
          )}

          {/* PAGE: Typing Logs & Administration */}
          {page === 'Typing Logs' && <AdminTypingLogs employees={employees} />}

          {/* PAGE: Employee Recognition & Appreciation */}
          {page === 'Employee Recognition' && (
            <AdminRecognitionManagement employees={employees} />
          )}

          {page === 'Live Monitoring' && (
            <LiveMonitoringPage />
          )}

          {page === 'Screenshots' && (
            <ScreenshotsPage employees={employees} />
          )}

          {page === 'Activity & Timeline' && (
            <ActivityTimelinePage employees={employees} />
          )}

          {page === 'Productivity Analytics' && (
            <ProductivityDashboardPage employees={employees} />
          )}

          {page === 'Productivity Rules' && (
            <ProductivityRulesPage />
          )}

          {page === 'Devices & Config' && (
            <DevicesConfigPage employees={employees} />
          )}
        </div>
      </main>
    </div>
  )
}
