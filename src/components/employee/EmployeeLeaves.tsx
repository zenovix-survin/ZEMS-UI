import { useEffect, useState, useMemo } from 'react'
import type {
  LeaveResponseDto,
  LeaveBalanceResDto,
  HolidayResponseDto,
  User,
  LeaveType,
  Employee,
  ApplyLeaveDto,
  Attendance,
} from '../../types/index.ts'
import {
  api,
  today,
  formatDate,
  resolveDepartment,
} from '../../services/api.ts'
import {
  LeavesIcon,
  PlusIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  CloseIcon,
  SearchIcon,
  CalendarIcon,
  BellIcon,
} from '../common/Icons.tsx'

interface EmployeeLeavesProps {
  user: User
}

export function EmployeeLeaves({ user }: EmployeeLeavesProps) {
  const [activeTab, setActiveTab] = useState<'my-leaves' | 'notified-leaves'>('my-leaves')
  const [leaves, setLeaves] = useState<LeaveResponseDto[]>([])
  const [notifiedLeaves, setNotifiedLeaves] = useState<LeaveResponseDto[]>([])
  const [balances, setBalances] = useState<LeaveBalanceResDto[]>([])
  const [holidays, setHolidays] = useState<HolidayResponseDto[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [attendance, setAttendance] = useState<Attendance[]>([])
  const [selectedLedgerYear, setSelectedLedgerYear] = useState<number>(new Date().getFullYear())
  const [showLedgerDetails, setShowLedgerDetails] = useState<boolean>(true)
  const [loading, setLoading] = useState(true)
  const [showApplyModal, setShowApplyModal] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Form states
  const [leaveType, setLeaveType] = useState<LeaveType>('Paid Leave')
  const [fromDate, setFromDate] = useState(today())
  const [toDate, setToDate] = useState(today())
  const [isHalfDay, setIsHalfDay] = useState(false)
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // Search box state for employee to notify
  const [notifySearch, setNotifySearch] = useState('')
  const [selectedNotifyEmployee, setSelectedNotifyEmployee] = useState<Employee | null>(null)
  const [isSearchingNotify, setIsSearchingNotify] = useState(false)

  const loadLeaveData = async () => {
    setLoading(true)
    setError('')
    try {
      const [myLeaves, myBalances, holidayList, allEmps, allRequests, myAtt] = await Promise.all([
        api.getMyLeave(user.id),
        api.getMyLeaveBalance(user.id),
        api.getHolidays(selectedLedgerYear),
        api.getDirectory().catch(() => api.getEmployees()),
        api.getAllRequests().catch(() => []),
        api.getMyAttendance().catch(() => []),
      ])

      setLeaves(myLeaves)
      setBalances(myBalances)
      setHolidays(holidayList)
      setAttendance(Array.isArray(myAtt) ? myAtt : [])
      setEmployees(allEmps.filter((e) => Number(e.id) !== Number(user.id)))

      // Leaves where this employee is selected as notified contact
      const sharedWithMe = allRequests.filter(
        (r) => Number(r.notifyEmployeeId) === Number(user.id),
      )
      setNotifiedLeaves(sharedWithMe)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load leave records')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadLeaveData()
  }, [user.id, selectedLedgerYear])

  // Year-wise Paid Leave & Leave Without Pay (LWP) calculation:
  // Rule: On not coming any day which counts as on-leave, in that month 1 leave is adjusted to
  // paid leave quota (max 1/mo) and remaining leaves are added into Leave Without Pay (LWP) box.
  const ledgerData = useMemo(() => {
    const yr = selectedLedgerYear
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ]

    let runningPl = 0
    let totalCredited = 0
    let totalPaidAdjusted = 0
    let totalLwp = 0

    const monthlyLogs = monthNames.map((mName, mIdx) => {
      const daysOffMap = new Map<string, number>()

      // 1. Approved / submitted leaves in this month
      leaves.forEach((l) => {
        const s = String(l.status || '').toLowerCase()
        if (s === 'rejected' || s === 'cancelled') return

        const d1 = new Date(l.fromDate)
        const d2 = new Date(l.toDate || l.fromDate)
        if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return

        const cur = new Date(d1)
        while (cur <= d2) {
          if (cur.getFullYear() === yr && cur.getMonth() === mIdx) {
            const dateStr = cur.toISOString().split('T')[0]
            const weight = l.isHalfDay ? 0.5 : 1
            daysOffMap.set(dateStr, Math.max(daysOffMap.get(dateStr) || 0, weight))
          }
          cur.setDate(cur.getDate() + 1)
        }
      })

      // 2. Attendance records marked Absent or On Leave
      attendance.forEach((att) => {
        if (!att.date) return
        const attD = new Date(att.date)
        if (Number.isNaN(attD.getTime())) return
        if (attD.getFullYear() === yr && attD.getMonth() === mIdx) {
          const dateStr = att.date.split('T')[0]
          const st = String(att.status || '').toLowerCase()
          if (
            st.includes('absent') ||
            st.includes('on leave') ||
            st.includes('leave') ||
            att.status === 2 ||
            String(att.status) === '2'
          ) {
            if (!daysOffMap.has(dateStr)) {
              daysOffMap.set(dateStr, 1)
            }
          }
        }
      })

      let totalDaysOff = 0
      daysOffMap.forEach((weight) => {
        totalDaysOff += weight
      })

      // In each month, 1 leave is adjusted to Paid Leave count,
      // and remaining leaves are added into Leave Without Pay (LWP) box
      const credited = 1.5
      const debitedPl = Math.min(1, totalDaysOff)
      const debitedLwp = Math.max(0, totalDaysOff - 1)

      runningPl = runningPl + credited - debitedPl
      totalCredited += credited
      totalPaidAdjusted += debitedPl
      totalLwp += debitedLwp

      let remarks = '1.5 PL credited'
      if (totalDaysOff === 0) {
        remarks = '1.5 PL credited • No leaves taken'
      } else if (totalDaysOff <= 1) {
        remarks = `${totalDaysOff} day adjusted to Paid Leave`
      } else {
        remarks = `1 day adjusted to Paid Leave • ${debitedLwp} day(s) added to LWP`
      }

      return {
        monthIndex: mIdx,
        monthName: mName,
        shortName: mName.slice(0, 3),
        credited,
        totalDaysOff,
        debitedPl,
        debitedCl: debitedPl,  
        debitedLwp,
        closingPl: Math.max(0, runningPl),
          closingCl: Math.max(0, runningPl), 
        remarks,
      }
    })

    return {
      monthlyLogs,
      totalCredited,
      totalPaidAdjusted,
        totalCasualAdjusted: totalPaidAdjusted,
      totalLwp,
      //  availableCl: availableBalance, 
      availablePl: Math.max(
        0,
        Number(
          balances.find(
            (b) => String(b.leaveType).toLowerCase() === 'paid leave'
          )?.available ?? 0
        )
      ),
    }
  }, [selectedLedgerYear, leaves, attendance, balances])

  const calculateDays = () => {
    if (isHalfDay) return 0.5
    if (!fromDate || !toDate) return 1
    const d1 = new Date(fromDate)
    const d2 = new Date(toDate)
    const diff = Math.floor((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1
    return diff > 0 ? diff : 1
  }

  // Filtered employees for notify search box
  const filteredNotifyEmployees = useMemo(() => {
    const q = notifySearch.trim().toLowerCase()
    if (!q) return employees.slice(0, 8)
    return employees
      .filter((e) => {
        const name = (e.fullName || '').toLowerCase()
        const code = (e.employeeCode || '').toLowerCase()
        const dept = (e.department || '').toLowerCase()
        return name.includes(q) || code.includes(q) || dept.includes(q)
      })
      .slice(0, 10)
  }, [employees, notifySearch])

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) {
      setError('Please provide a reason for your leave request.')
      return
    }
    if (toDate < fromDate) {
      setError('To Date cannot be earlier than From Date.')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      const daysCount = calculateDays()
      const dto: ApplyLeaveDto = {
        leaveType,
        fromDate,
        toDate,
        startDate: fromDate,
        endDate: toDate,
        daysCount,
        isHalfDay,
        reason: reason.trim(),
        notifyEmployeeId: selectedNotifyEmployee ? Number(selectedNotifyEmployee.id) : null,
        notifyEmployeeName: selectedNotifyEmployee ? selectedNotifyEmployee.fullName : null,
      }

      await api.applyLeave(user.id, dto)

      setSuccess(
        selectedNotifyEmployee
          ? `Leave application submitted! ${selectedNotifyEmployee.fullName} has been notified.`
          : 'Leave application submitted successfully!',
      )
      setShowApplyModal(false)
      setReason('')
      setSelectedNotifyEmployee(null)
      setNotifySearch('')
      await loadLeaveData()
      setTimeout(() => setSuccess(''), 5000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit leave application')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancelLeave = async (leaveId: number) => {
    if (!window.confirm('Are you sure you want to withdraw this leave request?')) return
    try {
      await api.cancelLeave(leaveId)
      setSuccess('Leave request has been withdrawn successfully.')
      await loadLeaveData()
      setTimeout(() => setSuccess(''), 5000)
    } catch {
      setError('Could not withdraw leave.')
    }
  }

  return (
    <div className="section-container">
      {/* Header with Apply Action */}
      <div className="leaves-header-card">
        <div>
          <h2>
            <LeavesIcon size={20} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
            Leave Management & Balances
          </h2>
          <p>Track your leave balances, submit time-off requests, and notify colleagues</p>
        </div>
        <button
          type="button"
          className="primary apply-leave-btn"
          onClick={() => {
            setShowApplyModal(true)
            setError('')
          }}
        >
          <PlusIcon size={16} />
          <span>Apply for Leave</span>
        </button>
      </div>

      {success && (
        <div className="alert success">
          <CheckCircleIcon size={16} />
          <span>{success}</span>
          <button onClick={() => setSuccess('')}>Dismiss</button>
        </div>
      )}

      {error && (
        <div className="alert error">
          <AlertCircleIcon size={16} />
          <span>{error}</span>
          <button onClick={() => setError('')}>Dismiss</button>
        </div>
      )}

      {/* Leave Balance Cards (Paid Leave, and Leave Without Pay LWP) */}
      <div className="leave-balances-grid">
        {/* Paid Leave Card (1 per month quota, remaining to LWP) */}
        <div className="leave-balance-card">
          <div className="balance-header">
            <span className="balance-name">Paid Leave</span>
            <span className="balance-ratio">
              {ledgerData.availablePl} / 12 Left
            </span>
          </div>
          <div className="balance-number" style={{ color: '#16a34a' }}>{ledgerData.availablePl}</div>
          <div className="balance-progress-bar">
            <div
              className="progress-fill"
              style={{
                width: `${Math.min(100, Math.max(0, (ledgerData.availablePl / 12) * 100))}%`,
                background: '#16a34a',
              }}
            />
          </div>
          <div className="balance-footer">
            <span>{ledgerData.totalPaidAdjusted} days adjusted (1/mo quota)</span>
            <span>12 total quota</span>
          </div>
        </div>

        {/* Sick Leave Card */}
        {/* {balances
          .filter((b) => b.leaveType.toLowerCase().includes('sick'))
          .map((b) => (
            <div key={b.leaveType} className="leave-balance-card">
              <div className="balance-header">
                <span className="balance-name">{b.leaveType}</span>
                <span className="balance-ratio">
                  {b.available} / {b.totalAllowed} Left
                </span>
              </div>
              <div className="balance-number" style={{ color: '#2563eb' }}>{b.available}</div>
              <div className="balance-progress-bar">
                <div
                  className="progress-fill"
                  style={{
                    width: `${
                      b.totalAllowed > 0
                        ? Math.min(100, Math.max(0, (b.available / b.totalAllowed) * 100))
                        : 0
                    }%`,
                    background: '#2563eb',
                  }}
                />
              </div>
              <div className="balance-footer">
                <span>{b.used} days taken</span>
                <span>{b.totalAllowed} total quota</span>
              </div>
            </div>
          ))} */}

        {/* Fallback Sick Leave Card if not in balances */}
        {/* {balances.filter((b) => b.leaveType.toLowerCase().includes('sick')).length === 0 && (
          <div className="leave-balance-card">
            <div className="balance-header">
              <span className="balance-name">Sick Leave (SL)</span>
              <span className="balance-ratio">10 / 10 Left</span>
            </div>
            <div className="balance-number" style={{ color: '#2563eb' }}>10</div>
            <div className="balance-progress-bar">
              <div className="progress-fill" style={{ width: '100%', background: '#2563eb' }} />
            </div>
            <div className="balance-footer">
              <span>0 days taken</span>
              <span>10 total quota</span>
            </div>
          </div>
        )} */}

        {/* LEAVE WITHOUT PAY (LWP) BOX */}
        <div
          className="leave-balance-card"
          style={{
            borderColor: ledgerData.totalLwp > 0 ? '#fca5a5' : '#e2e8f0',
            background: ledgerData.totalLwp > 0 ? '#fff5f5' : '#ffffff',
          }}
        >
          <div className="balance-header">
            <span
              className="balance-name"
              style={{ color: ledgerData.totalLwp > 0 ? '#b91c1c' : '#334155' }}
            >
              Leave Without Pay (LWP)
            </span>
            <span
              className="balance-ratio"
              style={{ color: ledgerData.totalLwp > 0 ? '#dc2626' : '#64748b' }}
            >
              {ledgerData.totalLwp} Unpaid Day(s)
            </span>
          </div>
          <div
            className="balance-number"
            style={{ color: ledgerData.totalLwp > 0 ? '#dc2626' : '#0f172a' }}
          >
            {ledgerData.totalLwp}
          </div>
          <div className="balance-progress-bar">
            <div
              className="progress-fill"
              style={{
                width: `${ledgerData.totalLwp > 0 ? 100 : 0}%`,
                background: '#ef4444',
              }}
            />
          </div>
          <div className="balance-footer">
            <span>Beyond 1 leave/month</span>
            <span style={{ color: '#dc2626', fontWeight: 600 }}>Unpaid Deduction</span>
          </div>
        </div>
      </div>

      {/* Small Box Carrying Year-wise Leave Credit & Debit Logs */}
      <div
        className="panel leave-ledger-box"
        style={{
          marginTop: '16px',
          marginBottom: '20px',
          padding: '16px 20px',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          background: '#ffffff',
          boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '14px',
            borderBottom: '1px solid #f1f5f9',
            paddingBottom: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: '#eff6ff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#2563eb',
              }}
            >
              <CalendarIcon size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                Year-wise Leave Credit &amp; Debit Logs
              </h3>
              <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                Monthly accrual (+1 CL), casual adjustment (max 1/mo), and excess leaves routed to Leave Without Pay (LWP)
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#475569' }}>Year:</label>
            <select
              value={selectedLedgerYear}
              onChange={(e) => setSelectedLedgerYear(Number(e.target.value))}
              style={{
                padding: '4px 10px',
                borderRadius: '6px',
                border: '1px solid #cbd5e1',
                fontSize: '13px',
                fontWeight: 600,
                background: '#f8fafc',
              }}
            >
              {[new Date().getFullYear(), new Date().getFullYear() - 1, new Date().getFullYear() - 2].map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="secondary"
              style={{ fontSize: '12px', padding: '4px 10px' }}
              onClick={() => setShowLedgerDetails((prev) => !prev)}
            >
              {showLedgerDetails ? 'Collapse Logs' : 'Expand Logs'}
            </button>
          </div>
        </div>

        {/* Quick summary badges */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            marginBottom: showLedgerDetails ? '14px' : '0',
          }}
        >
          <div
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              background: '#f0fdf4',
              border: '1px solid #bbf7d0',
              fontSize: '12px',
              color: '#166534',
            }}
          >
            <span>Total PL Credited: </span>
            <strong>+{ledgerData.totalCredited} PL</strong>
          </div>
          <div
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              background: '#eff6ff',
              border: '1px solid #bfdbfe',
              fontSize: '12px',
              color: '#1e40af',
            }}
          >
            <span>Paid Days Adjusted: </span>
            <strong>-{ledgerData.totalCasualAdjusted} PL</strong>
          </div>
          <div
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              background: ledgerData.totalLwp > 0 ? '#fef2f2' : '#f8fafc',
              border: `1px solid ${ledgerData.totalLwp > 0 ? '#fecaca' : '#e2e8f0'}`,
              fontSize: '12px',
              color: ledgerData.totalLwp > 0 ? '#991b1b' : '#64748b',
            }}
          >
            <span>Leave Without Pay (LWP): </span>
            <strong>{ledgerData.totalLwp} Day(s)</strong>
          </div>
          <div
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              background: '#fdf4ff',
              border: '1px solid #f0abfc',
              fontSize: '12px',
              color: '#86198f',
            }}
          >
            <span>Available PL Balance: </span>
            <strong>{ledgerData.availablePl} PL Left</strong>
          </div>
        </div>

        {/* Month-wise Table */}
        {showLedgerDetails && (
          <div className="table-wrap" style={{ maxHeight: '280px', overflowY: 'auto' }}>
            <table style={{ fontSize: '12px' }}>
              <thead>
                <tr>
                  <th style={{ padding: '8px 10px' }}>MONTH</th>
                  <th style={{ padding: '8px 10px' }}>CREDITED</th>
                  <th style={{ padding: '8px 10px' }}>DAYS OFF / ABSENT</th>
                  <th style={{ padding: '8px 10px' }}>ADJUSTED TO CASUAL</th>
                  <th style={{ padding: '8px 10px' }}>LEAVE WITHOUT PAY (LWP)</th>
                  <th style={{ padding: '8px 10px' }}>CLOSING CL</th>
                  <th style={{ padding: '8px 10px' }}>LOG REMARKS</th>
                </tr>
              </thead>
              <tbody>
                {ledgerData.monthlyLogs.map((log) => (
                  <tr key={log.monthIndex}>
                    <td style={{ padding: '6px 10px', fontWeight: 600 }}>
                      {log.monthName} {selectedLedgerYear}
                    </td>
                    <td style={{ padding: '6px 10px' }}>
                      <span
                        style={{
                          background: '#dcfce7',
                          color: '#15803d',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          fontWeight: 700,
                        }}
                      >
                        +{log.credited} PL
                      </span>
                    </td>
                    <td style={{ padding: '6px 10px' }}>
                      {log.totalDaysOff > 0 ? (
                        <span style={{ fontWeight: 600, color: '#334155' }}>
                          {log.totalDaysOff} day(s)
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: '6px 10px' }}>
                      {log.debitedCl > 0 ? (
                        <span
                          style={{
                            background: '#eff6ff',
                            color: '#1d4ed8',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            fontWeight: 600,
                          }}
                        >
                          -{log.debitedCl} CL
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>0</span>
                      )}
                    </td>
                    <td style={{ padding: '6px 10px' }}>
                      {log.debitedLwp > 0 ? (
                        <span
                          style={{
                            background: '#fee2e2',
                            color: '#dc2626',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            fontWeight: 700,
                          }}
                        >
                          +{log.debitedLwp} Day(s) LWP
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>0</span>
                      )}
                    </td>
                    <td style={{ padding: '6px 10px', fontWeight: 700, color: '#0f172a' }}>
                      {log.closingCl} CL
                    </td>
                    <td style={{ padding: '6px 10px', color: '#64748b' }}>{log.remarks}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Leaves History & Holidays split view */}
      <div className="leaves-split-grid">
        {/* Left: Leave Requests Table with Tabs */}
        <div className="panel leaves-history-panel">
          <div className="panel-heading" style={{ flexWrap: 'wrap', gap: '12px' }}>
            <div className="leave-tabs-wrapper">
              <button
                type="button"
                className={`leave-tab-btn ${activeTab === 'my-leaves' ? 'active' : ''}`}
                onClick={() => setActiveTab('my-leaves')}
              >
                <span>My Applications</span>
                <span className="tab-count-badge">{leaves.length}</span>
              </button>
              <button
                type="button"
                className={`leave-tab-btn ${activeTab === 'notified-leaves' ? 'active' : ''}`}
                onClick={() => setActiveTab('notified-leaves')}
              >
                <BellIcon size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                <span>Notified to Me</span>
                {notifiedLeaves.length > 0 && (
                  <span className="tab-count-badge highlight">{notifiedLeaves.length}</span>
                )}
              </button>
            </div>

            <button
              type="button"
              className="secondary"
              style={{ fontSize: '12px', padding: '5px 10px' }}
              onClick={() => void loadLeaveData()}
            >
              Refresh
            </button>
          </div>

          {activeTab === 'my-leaves' ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>LEAVE TYPE</th>
                    <th>DATES</th>
                    <th>DAYS</th>
                    <th>REASON</th>
                    <th>STATUS</th>
                    <th>REMARKS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={6} className="empty">
                        Loading leave records...
                      </td>
                    </tr>
                  )}
                  {!loading && leaves.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty">
                        No leave applications found. Click "Apply for Leave" above.
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    leaves.map((l) => {
                      const statusClass = String(l.status).toLowerCase()
                      return (
                        <tr key={l.id}>
                          <td>
                            <strong>{l.leaveType}</strong>
                            <span className="subtext">Applied: {formatDate(l.appliedOn)}</span>
                          </td>
                          <td>
                            {formatDate(l.fromDate)}
                            {l.fromDate !== l.toDate && ` → ${formatDate(l.toDate)}`}
                          </td>
                          <td>
                            <strong>
                              {l.daysCount} {l.daysCount === 1 ? 'day' : 'days'}
                            </strong>
                            {l.isHalfDay && <span className="subtext">Half Day</span>}
                          </td>
                          <td style={{ maxWidth: '240px', whiteSpace: 'normal' }}>
                            <div>{l.reason}</div>
                            {l.notifyEmployeeName && (
                              <div
                                style={{
                                  marginTop: '4px',
                                  fontSize: '11px',
                                  color: '#0f766e',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  background: '#f0fdf4',
                                  padding: '2px 6px',
                                  borderRadius: '4px',
                                  border: '1px solid #bbf7d0',
                                }}
                              >
                                <span>🔔 Notified:</span>
                                <strong>{l.notifyEmployeeName}</strong>
                              </div>
                            )}
                           
                          </td>
                          <td>
                            <span className={`badge ${statusClass}`}>{l.status}</span>
                          </td>
                         <td style={{ maxWidth: '240px', whiteSpace: 'normal' }}>
  {l.remark?.trim() ? (
    <span className="approver-note">{l.remark}</span>
  ) : (
    <span style={{ color: '#94a3b8' }}>—</span>
  )}
</td>
                          <td>
                            {String(l.status).toLowerCase() === 'pending' ? (
                              <button
                                type="button"
                                className="secondary"
                                style={{
                                  padding: '4px 10px',
                                  fontSize: '11.5px',
                                  color: '#dc2626',
                                  borderColor: '#fca5a5',
                                }}
                                onClick={() => handleCancelLeave(l.id)}
                              >
                                Withdraw
                              </button>
                            ) : (
                              <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>COLLEAGUE</th>
                    <th>LEAVE TYPE</th>
                    <th>DATES</th>
                    <th>DAYS</th>
                    <th>REASON</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr>
                      <td colSpan={6} className="empty">
                        Loading shared notifications...
                      </td>
                    </tr>
                  )}
                  {!loading && notifiedLeaves.length === 0 && (
                    <tr>
                      <td colSpan={6} className="empty">
                        No colleague leave requests have notified you yet.
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    notifiedLeaves.map((l) => {
                      const statusClass = String(l.status).toLowerCase()
                      return (
                        <tr key={l.id}>
                          <td>
                            <strong>{l.employeeName || `EMP #${l.employeeId}`}</strong>
                            {l.employeeCode && (
                              <span className="subtext">{l.employeeCode}</span>
                            )}
                            {l.department && (
                              <span className="subtext">{l.department}</span>
                            )}
                          </td>
                          <td>
                            <strong>{l.leaveType}</strong>
                            <span className="subtext">Applied: {formatDate(l.appliedOn)}</span>
                          </td>
                          <td>
                            {formatDate(l.fromDate)}
                            {l.fromDate !== l.toDate && ` → ${formatDate(l.toDate)}`}
                          </td>
                          <td>
                            <strong>
                              {l.daysCount} {l.daysCount === 1 ? 'day' : 'days'}
                            </strong>
                            {l.isHalfDay && <span className="subtext">Half Day</span>}
                          </td>


                         <td style={{ maxWidth: '240px', whiteSpace: 'normal' }}>
  {l.remark?.trim() ? (
    <span className="approver-note">{l.remark}</span>
  ) : (
    <span style={{ color: '#94a3b8' }}>—</span>
  )}
</td>
                          <td>
                            <span className={`badge ${statusClass}`}>{l.status}</span>
                          </td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right: Company Holidays Card */}
        <div className="panel holidays-panel">
          <div className="panel-heading">
            <div>
              <h3>
                <CalendarIcon size={16} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                Holidays
              </h3>
              <p>Company Holiday Calendar</p>
            </div>
          </div>
          <div className="holidays-list">
            {holidays.length === 0 && (
              <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8', fontSize: '13px' }}>
                No upcoming holidays found.
              </div>
            )}
            {holidays.map((h) => (
              <div key={h.id} className="holiday-item">
                <div className="holiday-date-badge">
                  <span className="hol-month">
                    {new Date(h.date).toLocaleDateString('en-US', { month: 'short' })}
                  </span>
                  <span className="hol-day">{new Date(h.date).getDate()}</span>
                </div>
                <div className="holiday-info">
                  <strong>{h.title}</strong>
                  <span>
                    {h.day} • <span className="holiday-tag">{h.type || 'Company'} Holiday</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Apply Leave Modal */}
      {showApplyModal && (
        <div className="modal-backdrop" onClick={() => setShowApplyModal(false)}>
          <div
            className="modal-content"
            style={{ maxWidth: '560px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3>Apply for Leave / Time Off</h3>
                <small style={{ color: '#64748b' }}>
                  Submit request for manager review and optionally notify team members
                </small>
              </div>
              <button
                className="close-btn"
                onClick={() => setShowApplyModal(false)}
                aria-label="Close"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <form onSubmit={handleApplyLeave} className="apply-leave-form">
              <div className="form-group-modal">
                <label>Leave Type *</label>
                <select
                  value={leaveType}
                  onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                  required
                >
                  <option value="Paid Leave">Paid Leave (PL)</option>
                  {/* <option value="Sick Leave">Sick Leave (SL)</option> */}
                  {/* <option value="Unpaid Leave">Unpaid Leave / LWP</option> */}
                </select>
              </div>

              <div className="date-row">
                <div className="form-group-modal">
                  <label>From Date *</label>
                  <input
                    type="date"
                    required
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                  />
                </div>
                <div className="form-group-modal">
                  <label>To Date *</label>
                  <input
                    type="date"
                    required
                    value={toDate}
                    min={fromDate}
                    onChange={(e) => setToDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group-modal">
                <label className="checkbox-label" style={{ cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={isHalfDay}
                    onChange={(e) => setIsHalfDay(e.target.checked)}
                  />
                  <span>This is a Half-Day Leave</span>
                </label>
              </div>

              <div className="leave-calc-summary">
                Total Leave Days Requested: <strong>{calculateDays()} day(s)</strong>
              </div>

              {/* SEARCH BOX TO NOTIFY EMPLOYEE */}
              <div className="form-group-modal notify-employee-section">
                <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Notify Employee (Team Handover / Manager)</span>
                  <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 'normal' }}>
                    Optional
                  </span>
                </label>

                {selectedNotifyEmployee ? (
                  <div className="selected-notify-chip">
                    <div className="notify-chip-avatar">
                      {selectedNotifyEmployee.fullName.slice(0, 2).toUpperCase()}
                    </div>
                    <div className="notify-chip-details">
                      <strong>{selectedNotifyEmployee.fullName}</strong>
                      <small>
                        {selectedNotifyEmployee.employeeCode} • {resolveDepartment(selectedNotifyEmployee)}
                      </small>
                    </div>
                    <button
                      type="button"
                      className="notify-chip-remove"
                      onClick={() => {
                        setSelectedNotifyEmployee(null)
                        setNotifySearch('')
                      }}
                      title="Change selected employee"
                    >
                      <CloseIcon size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="notify-search-container">
                    <div className="notify-search-input-wrap">
                      <SearchIcon size={16} className="notify-search-icon" />
                      <input
                        type="text"
                        placeholder="Search employee by name, code, or department..."
                        value={notifySearch}
                        onChange={(e) => {
                          setNotifySearch(e.target.value)
                          setIsSearchingNotify(true)
                        }}
                        onFocus={() => setIsSearchingNotify(true)}
                        className="notify-search-input"
                      />
                      {notifySearch && (
                        <button
                          type="button"
                          className="notify-clear-btn"
                          onClick={() => {
                            setNotifySearch('')
                            setIsSearchingNotify(false)
                          }}
                        >
                          <CloseIcon size={14} />
                        </button>
                      )}
                    </div>

                    {isSearchingNotify && (
                      <div className="notify-dropdown-menu">
                        <div className="notify-dropdown-header">
                          <span>Select colleague or manager to notify:</span>
                          <button
                            type="button"
                            className="notify-dropdown-close"
                            onClick={() => setIsSearchingNotify(false)}
                          >
                            Close
                          </button>
                        </div>
                        <div className="notify-dropdown-list">
                          {filteredNotifyEmployees.length === 0 ? (
                            <div className="notify-dropdown-empty">
                              No matching employees found
                            </div>
                          ) : (
                            filteredNotifyEmployees.map((emp) => (
                              <button
                                key={emp.id}
                                type="button"
                                className="notify-dropdown-item"
                                onClick={() => {
                                  setSelectedNotifyEmployee(emp)
                                  setIsSearchingNotify(false)
                                  setNotifySearch('')
                                }}
                              >
                                <div className="notify-item-avatar">
                                  {emp.fullName.slice(0, 2).toUpperCase()}
                                </div>
                                <div className="notify-item-info">
                                  <strong>{emp.fullName}</strong>
                                  <small>
                                    {emp.employeeCode} • {resolveDepartment(emp)}
                                  </small>
                                </div>
                                <span className="notify-item-select-tag">Select</span>
                              </button>
                            ))
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                <small style={{ display: 'block', marginTop: '4px', color: '#64748b', fontSize: '11.5px' }}>
                  The selected employee will receive this leave request directly on their dashboard.
                </small>
              </div>

              <div className="form-group-modal">
                <label>Reason for Leave *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Please state the purpose of your leave..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setShowApplyModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit Leave Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
