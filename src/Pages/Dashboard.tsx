import { useState, useEffect } from 'react'
import type { Employee, Attendance, CelebrationNotificationDto } from '../types/index.ts'
import {
  today,
  formatDate,
  formatTimeOnly,
  formatMinutes,
  statusText,
  celebrationService,
  feedbackService,
} from '../services/api.ts'
import { LeavesIcon, EyeIcon, CorrectionIcon, TrophyIcon } from '../components/common/Icons.tsx'
import { PunchLogsModal } from '../components/common/PunchLogsModal.tsx'

interface DashboardPageProps {
  employees: Employee[]
  attendance: Attendance[]
  totalCount: number
  pendingLeavesCount: number
  pendingCorrectionsCount?: number
  onNavigate: (page: string) => void
  onRefreshAttendance: () => Promise<void>
}

export function DashboardPage({
  employees,
  attendance,
  totalCount,
  pendingLeavesCount,
  pendingCorrectionsCount,
  onNavigate,
  onRefreshAttendance,
}: DashboardPageProps) {
  const [selectedLogAttendance, setSelectedLogAttendance] = useState<Attendance | null>(null)
  const [celebrationNotifs, setCelebrationNotifs] = useState<CelebrationNotificationDto[]>([])
  const [newFeedbackCount, setNewFeedbackCount] = useState<number>(0)

  useEffect(() => {
    void celebrationService.getAdminNotifications(7).then((res) => {
      setCelebrationNotifs(res || [])
    }).catch(() => {})

    void feedbackService.getFeedbacks().then((res) => {
      const unreviewed = (res || []).filter((f) => f.status === 'New')
      setNewFeedbackCount(unreviewed.length)
    }).catch(() => {})
  }, [])

  const presentCount = attendance.filter((a) => {
    const s = String(a.status).toLowerCase()
    return s === '1' || s.includes('present')
  }).length

  const lateCount = attendance.filter((a) => a.isLate).length

  const absentCount = attendance.filter((a) => {
    const s = String(a.status).toLowerCase()
    return s === '2' || s === '4' || s.includes('absent') || s.includes('leave')
  }).length

  return (
    <>
      {celebrationNotifs.length > 0 && (
        <div
          style={{
            background: 'linear-gradient(135deg, #eff6ff 0%, #f0fdf4 100%)',
            border: '1px solid #bfdbfe',
            borderRadius: '12px',
            padding: '12px 18px',
            marginBottom: '16px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            boxShadow: '0 2px 6px rgba(37, 99, 235, 0.05)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '20px' }}>🎉</span>
            <div>
              <strong style={{ color: '#1e3a8a', fontSize: '13px' }}>
                Upcoming Employee Milestones (Next 7 Days):
              </strong>{' '}
              <span style={{ color: '#1e293b', fontSize: '13px' }}>
                {celebrationNotifs
                  .slice(0, 3)
                  .map(
                    (n) =>
                      `${n.employeeName} (${Number(n.type) === 2 ? '🎂 Birthday' : '🎊 Anniversary'} in ${n.daysRemaining}d)`,
                  )
                  .join(' • ')}
                {celebrationNotifs.length > 3 ? ` and ${celebrationNotifs.length - 3} more...` : ''}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="secondary"
            style={{
              padding: '4px 12px',
              fontSize: '12px',
              color: '#1d4ed8',
              borderColor: '#93c5fd',
              backgroundColor: '#ffffff',
            }}
            onClick={() => onNavigate('Employee Recognition')}
          >
            Open Celebrations Hub →
          </button>
        </div>
      )}

      <div className="welcome">
        <div>
          <h2>Attendance Overview</h2>
          <p>Real-time workforce attendance metrics and live biometric logs.</p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => onNavigate('Daily Attendance')}
        >
          View Daily Attendance →
        </button>
      </div>

      <div className="stats">
        <div className="stat-card">
          <span>Registered Employees</span>
          <strong>{employees.length}</strong>
          <small>Active in organization</small>
        </div>
        <div className="stat-card">
          <span>Present</span>
          <strong style={{ color: '#16845b' }}>{presentCount}</strong>
          <small>Today attendance records</small>
        </div>
        <div className="stat-card">
          <span>Late Arrivals</span>
          <strong style={{ color: '#b86b09' }}>{lateCount}</strong>
          <small>Today Late Arrival</small>
        </div>
        <div className="stat-card">
          <span>On Leave / Absent</span>
          <strong style={{ color: '#c04444' }}>{absentCount}</strong>
          <small>Records marked absent</small>
        </div>
        <div
          className="stat-card"
          style={{
            cursor: 'pointer',
            borderLeft: '4px solid #f59e0b',
            background: pendingLeavesCount > 0 ? '#fffbeb' : '#ffffff',
          }}
          onClick={() => onNavigate('Leave Management')}
          title="Click to view and review employee leave requests"
        >
          <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Pending Leaves</span>
            <LeavesIcon size={14} style={{ color: '#d97706' }} />
          </span>
          <strong style={{ color: '#d97706' }}>{pendingLeavesCount}</strong>
          <small style={{ color: '#b45309', fontWeight: 500 }}>Review applications →</small>
        </div>
        {typeof pendingCorrectionsCount === 'number' && (
          <div
            className="stat-card"
            style={{
              cursor: 'pointer',
              borderLeft: '4px solid #8b5cf6',
              background: pendingCorrectionsCount > 0 ? '#f5f3ff' : '#ffffff',
            }}
            onClick={() => onNavigate('Punch Corrections')}
            title="Click to view and review employee punch correction requests"
          >
            <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Punch Corrections</span>
              <CorrectionIcon size={14} style={{ color: '#7c3aed' }} />
            </span>
            <strong style={{ color: '#7c3aed' }}>{pendingCorrectionsCount}</strong>
            <small style={{ color: '#6d28d9', fontWeight: 500 }}>Review requests →</small>
          </div>
        )}
        <div
          className="stat-card"
          style={{
            cursor: 'pointer',
            borderLeft: '4px solid #059669',
            background: celebrationNotifs.length > 0 ? '#ecfdf5' : '#ffffff',
          }}
          onClick={() => onNavigate('Employee Recognition')}
          title="Click to view employee celebrations and upcoming milestones"
        >
          <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Celebrations (7d)</span>
            <TrophyIcon size={14} style={{ color: '#059669' }} />
          </span>
          <strong style={{ color: '#059669' }}>{celebrationNotifs.length}</strong>
          <small style={{ color: '#047857', fontWeight: 500 }}>Upcoming wishes →</small>
        </div>
        <div
          className="stat-card"
          style={{
            cursor: 'pointer',
            borderLeft: '4px solid #7c3aed',
            background: newFeedbackCount > 0 ? '#fdf4ff' : '#ffffff',
          }}
          onClick={() => onNavigate('Employee Recognition')}
          title="Click to view employee feedback submissions"
        >
          <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>Staff Feedback</span>
            <span style={{ fontSize: '13px' }}>💬</span>
          </span>
          <strong style={{ color: '#7c3aed' }}>{newFeedbackCount}</strong>
          <small style={{ color: '#6d28d9', fontWeight: 500 }}>
            {newFeedbackCount > 0 ? `${newFeedbackCount} new unread →` : 'View inbox →'}
          </small>
        </div>
      </div>

      <section className="panel" style={{ marginTop: '24px' }}>
        <div className="panel-heading">
          <div>
            <h2>Today&apos;s Attendance Snapshot</h2>
            <p>{totalCount} total entries registered for {formatDate(today())}</p>
          </div>
          <button
            type="button"
            className="secondary"
            onClick={() => void onRefreshAttendance()}
          >
            Refresh
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>DATE</th>
                <th>DEPARTMENT</th>
                <th>IN TIME</th>
                <th>TOTAL BREAK</th>
                <th>TOTAL PRESENT TIME</th>
                <th>STATUS</th>
                <th>LATE</th>
                <th>VIEW LOGS</th>
              </tr>
            </thead>
            <tbody>
              {attendance.slice(0, 10).map((a) => {
                const statusLabel = statusText(a.status)
                const badgeClass = statusLabel.toLowerCase().replaceAll(' ', '-')
                return (
                  <tr key={a.id}>
                    <td>
                      <strong>{a.employeeName || 'Staff Member'}</strong>
                      <span className="subtext">{a.employeeCode}</span>
                    </td>
                    <td>{formatDate(a.date)}</td>
                    <td>
                      <span style={{ fontWeight: 500, color: '#0369a1' }}>
                        {a.department || '—'}
                      </span>
                    </td>
                    <td>{formatTimeOnly(a.firstIn)}</td>
                    <td>{formatMinutes(a.breakMinutes)}</td>
                    <td>
                      <strong>{formatMinutes(a.workedMinutes)}</strong>
                    </td>
                    <td>
                      <span className={`badge ${badgeClass}`}>{statusLabel}</span>
                    </td>
                    <td>
                      {a.isLate ? (
                        <span className="late-badge">{a.lateMinutes} min</span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="secondary"
                        style={{
                          padding: '4px 10px',
                          fontSize: '12px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                        }}
                        onClick={() => setSelectedLogAttendance(a)}
                      >
                        <EyeIcon size={12} /> View Logs
                      </button>
                    </td>
                  </tr>
                )
              })}
              {attendance.length === 0 && (
                <tr>
                  <td colSpan={9} className="empty">
                    No attendance records available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {selectedLogAttendance && (
        <PunchLogsModal
          attendance={selectedLogAttendance}
          onClose={() => setSelectedLogAttendance(null)}
        />
      )}
    </>
  )
}
