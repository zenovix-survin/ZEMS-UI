import { useEffect, useState } from 'react'
import type { Attendance, Punch, Shift, User, AttendanceCorrectionRequest } from '../../types/index.ts'
import {
  api,
  today,
  formatDate,
  formatMinutes,
  statusText,
} from '../../services/api.ts'
import { PunchLogsModal } from '../common/PunchLogsModal.tsx'
import { CheckCircleIcon, EyeIcon, CorrectionIcon } from '../common/Icons.tsx'
import { EmployeeDocumentWindow } from './EmployeeDocumentWindow.tsx'
import { RaiseCorrectionModal } from './RaiseCorrectionModal.tsx'
import { EmployeeCorrectionHistoryModal } from './EmployeeCorrectionHistoryModal.tsx'

interface EmployeeAttendanceProps {
  user: User
}

function getPunchDateString(raw: string | undefined): string {
  if (!raw) return ''
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)
  const isoStr = hasTimezone ? raw : (raw.includes('T') ? `${raw}Z` : raw)
  const d = new Date(isoStr)
  if (!Number.isNaN(d.getTime())) {
    const istTimeStr = d.toLocaleTimeString('en-US', {
      timeZone: 'Asia/Kolkata',
      hour12: false,
      hour: '2-digit',
    })
    const istHour = parseInt(istTimeStr, 10)
    const istDate = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
    // For overnight shifts (6 PM - 2 AM): punches from 12 AM to 6 AM belong to previous shift date
    if (istHour >= 0 && istHour < 6) {
      const prev = new Date(d.getTime() - 24 * 60 * 60 * 1000)
      return prev.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
    }
    return istDate
  }
  const match = String(raw).match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : ''
}

function parseTimeToMinutes(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(timeStr)
  const utcVal = hasTimezone ? timeStr : `${timeStr}Z`
  const d = new Date(utcVal)
  if (!Number.isNaN(d.getTime())) {
    const istTime = d.toLocaleTimeString('en-GB', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    })
    const [h, m] = istTime.split(':').map(Number)
    return h * 60 + m
  }
  const match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i)
  if (match) {
    let h = parseInt(match[1], 10)
    const m = parseInt(match[2], 10)
    const meridiem = match[3] ? match[3].toUpperCase() : null
    if (meridiem === 'PM' && h < 12) h += 12
    if (meridiem === 'AM' && h === 12) h = 0
    return h * 60 + m
  }
  return null
}

function parseShiftStartFromStr(str: string | null | undefined): number | null {
  if (!str) return null
  const m = str.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i)
  if (!m) return null
  let h = parseInt(m[1], 10)
  const min = parseInt(m[2], 10)
  const meridiem = m[3] ? m[3].toUpperCase() : null
  if (meridiem === 'PM' && h < 12) h += 12
  if (meridiem === 'AM' && h === 12) h = 0
  return h * 60 + min
}

export function EmployeeAttendance({ user }: EmployeeAttendanceProps) {
  const [attendance, setAttendance] = useState<Attendance[]>([])
  const [punches, setPunches] = useState<Punch[]>([])
  const [shiftStartMinutes, setShiftStartMinutes] = useState<number>(18 * 60) // default 06:00 PM
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [from, setFrom] = useState(() => {
    // Default to last 30 days
    const d = new Date()
    d.setDate(d.getDate() - 30)
    return d.toISOString().split('T')[0]
  })
  const [to, setTo] = useState(today())
  const [selectedLogRecord, setSelectedLogRecord] = useState<Attendance | null>(null)
  const [correctionTargetRecord, setCorrectionTargetRecord] = useState<Attendance | null>(null)
  const [correctionRequests, setCorrectionRequests] = useState<AttendanceCorrectionRequest[]>([])
  const [showHistoryModal, setShowHistoryModal] = useState(false)

  const loadMyAttendance = async () => {
    setLoading(true)
    setError('')
    try {
      // 1. Fetch attendance records
      let items = await api.getMyAttendance(from, to)
      if (!items || items.length === 0) {
        const res = await api.getAttendance(from, to, 1, 100, user.id)
        items = res?.items || []
      }
      const normalizedItems: Attendance[] = (items || []).map((item) => ({
        ...item,
        employeeId:
          item.employeeId ||
          (item as unknown as { empId?: number; userId?: number }).empId ||
          (item as unknown as { empId?: number; userId?: number }).userId ||
          user.id,
        employeeName: item.employeeName || user.fullName,
        employeeCode: item.employeeCode || user.employeeCode,
      }))
      setAttendance(normalizedItems)

      // 2. Fetch correction requests
      try {
        const reqs = await api.getMyCorrectionRequests(user.id)
        setCorrectionRequests(Array.isArray(reqs) ? reqs : [])
      } catch {
        setCorrectionRequests([])
      }

      // 3. Fetch employee raw punches
      try {
        const punchLogs = await api.getMyPunchLogs()
        setPunches(Array.isArray(punchLogs) ? punchLogs : [])
      } catch {
        setPunches([])
      }

      // 3. Load profile / shift to determine shift start time
      try {
        let profile = null
        try {
          profile = await api.getMyProfile()
        } catch {
          // ignore
        }
        let parsedStart: number | null = null
        if (profile?.shiftTime) {
          parsedStart = parseShiftStartFromStr(profile.shiftTime)
        }
        if (parsedStart === null) {
          const shifts = await api.getShifts()
          const matchedShift = (shifts as Shift[]).find(
            (s) =>
              s.id === profile?.shiftId ||
              (s as unknown as { shiftId?: number }).shiftId === profile?.shiftId,
          )
          if (matchedShift?.startTime) {
            parsedStart = parseShiftStartFromStr(matchedShift.startTime)
          }
        }
        if (parsedStart !== null) {
          setShiftStartMinutes(parsedStart)
        }
      } catch {
        // use default 06:00 PM
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your attendance')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadMyAttendance()
  }, [from, to, user.id])

  // Helper to calculate late info for an attendance record based on punch logs
  const getDayInfo = (rec: Attendance) => {
    const targetDate = (rec.date || '').split('T')[0]

    // Find all punches for this specific day
    const dayPunches = punches.filter((p) => {
      const rawTime = p.punchTimeUtc || (p as unknown as { punchTime?: string }).punchTime || ''
      return getPunchDateString(rawTime) === targetDate
    })

    // Sort earliest to latest
    dayPunches.sort((a, b) => {
      const tA = new Date(a.punchTimeUtc || (a as unknown as { punchTime?: string }).punchTime || '').getTime()
      const tB = new Date(b.punchTimeUtc || (b as unknown as { punchTime?: string }).punchTime || '').getTime()
      return (Number.isNaN(tA) ? 0 : tA) - (Number.isNaN(tB) ? 0 : tB)
    })

    const earliestPunch = dayPunches[0]
    const latestPunch = dayPunches.length > 1 ? dayPunches[dayPunches.length - 1] : null

    const fIn =
      rec.firstIn ||
      (earliestPunch
        ? earliestPunch.punchTimeUtc || (earliestPunch as unknown as { punchTime?: string }).punchTime
        : null)

    const lOut =
      rec.lastOut ||
      (latestPunch
        ? latestPunch.punchTimeUtc || (latestPunch as unknown as { punchTime?: string }).punchTime
        : null)

    const statusLower = statusText(rec.status).toLowerCase()
    // If absent, on leave, holiday or no punch recorded
    if (!fIn || statusLower === 'absent' || statusLower === 'on leave' || statusLower === 'holiday') {
      return {
        firstIn: fIn,
        lastOut: lOut,
        isLate: false,
        lateMinutes: 0,
        displayText: '—',
      }
    }

    // If backend explicitly marked as late
    if (rec.isLate && rec.lateMinutes > 0) {
      return {
        firstIn: fIn,
        lastOut: lOut,
        isLate: true,
        lateMinutes: rec.lateMinutes,
        displayText: `${rec.lateMinutes} min`,
      }
    }

    // Calculate late arrival from punch time
    const punchInMinutes = parseTimeToMinutes(fIn)
    const graceMinutes = 15 // 15-minute standard grace period

    if (punchInMinutes !== null) {
      const diff = punchInMinutes - shiftStartMinutes
      if (diff > graceMinutes) {
        return {
          firstIn: fIn,
          lastOut: lOut,
          isLate: true,
          lateMinutes: diff,
          displayText: `${diff} min`,
        }
      }
      return {
        firstIn: fIn,
        lastOut: lOut,
        isLate: false,
        lateMinutes: 0,
        displayText: 'On Time',
      }
    }

    return {
      firstIn: fIn,
      lastOut: lOut,
      isLate: Boolean(rec.isLate),
      lateMinutes: rec.lateMinutes || 0,
      displayText: rec.isLate ? `${rec.lateMinutes || 0} min` : 'On Time',
    }
  }

  // Calculate statistics based on calculated day info
  const presentDays = attendance.filter(
    (a) => statusText(a.status).toLowerCase() === 'present',
  ).length
  const lateDays = attendance.filter((a) => getDayInfo(a).isLate).length

  const leaveDays = attendance.filter((a) => {
  const status = statusText(a.status).toLowerCase()
  return status === 'on leave'
}).length
  const totalWorkedMins = attendance.reduce((sum, a) => sum + (a.workedMinutes || 0), 0)

  return (
    <div className="section-container">
      {success && (
        <div className="alert success">
          <CheckCircleIcon size={16} />
          <span>{success}</span>
          <button onClick={() => setSuccess('')}>Dismiss</button>
        </div>
      )}

      {error && (
        <div className="alert error">
          <span>{error}</span>
          <button onClick={() => setError('')}>Dismiss</button>
        </div>
      )}

      {/* Metrics Cards */}
      <div className="stats">
        <div className="stat-card">
          <span>Days Present</span>
          <strong style={{ color: '#16845b' }}>{presentDays}</strong>
        </div>
        <div className="stat-card">
          <span>Late Arrivals</span>
          <strong style={{ color: '#b86b09' }}>{lateDays}</strong>
        </div>
        <div className="stat-card">
          <span>Total Hours Worked</span>
          <strong style={{ color: '#147bd1' }}>{formatMinutes(totalWorkedMins)}</strong>
        </div>
       <div className="stat-card">
  <span>Leaves</span>
  <strong style={{ color: '#64748b' }}>{leaveDays}</strong>
</div>
      </div>

      {/* Requested Documents Window for Employee */}
      <EmployeeDocumentWindow user={user} />

      {/* Attendance Log Table Panel */}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>My Attendance Records</h2>
            <p>Showing records from {formatDate(from)} to {formatDate(to)}</p>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="button"
              className="secondary"
              onClick={() => setShowHistoryModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '13px',
                padding: '6px 12px',
              }}
            >
              <CorrectionIcon size={15} />
              <span>My Correction Requests</span>
              {correctionRequests.length > 0 && (
                <span
                  style={{
                    background: '#e0e7ff',
                    color: '#3730a3',
                    padding: '1px 6px',
                    borderRadius: '10px',
                    fontSize: '11px',
                    fontWeight: 600,
                  }}
                >
                  {correctionRequests.length}
                </span>
              )}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => void loadMyAttendance()}
              disabled={loading}
              style={{ fontSize: '13px', padding: '6px 12px' }}
            >
              {loading ? 'Refreshing...' : 'Refresh Records'}
            </button>
          </div>
        </div>

        <div className="filters">
          <label>
            From Date
            <input
              type="date"
              max={today()}
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </label>
          <label>
            To Date
            <input
              type="date"
              max={today()}
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </label>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                const d = new Date()
                setFrom(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`)
                setTo(today())
              }}
            >
              This Month
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                const d = new Date()
                d.setDate(d.getDate() - 30)
                setFrom(d.toISOString().split('T')[0])
                setTo(today())
              }}
            >
              Last 30 Days
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>DATE</th>
                <th>TOTAL BREAK</th>
                <th>TOTAL PRESENT TIME</th>
                <th>STATUS</th>
                <th>LATE</th>
                <th>BIOMETRIC LOGS</th>
                <th>PUNCH CORRECTION</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="empty">
                    Loading attendance records...
                  </td>
                </tr>
              )}
              {!loading && attendance.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty">
                    No attendance records found for this period.
                  </td>
                </tr>
              )}
              {!loading &&
                attendance.map((rec) => {
                  const label = statusText(rec.status)
                  const badgeClass = label.toLowerCase().replaceAll(' ', '-')
                  const dayInfo = getDayInfo(rec)
                  const rowDate = (rec.date || '').split('T')[0]
                  const matchingReq = correctionRequests.find(
                    (cr) => (cr.date || '').split('T')[0] === rowDate,
                  )

                  return (
                     <tr key={rec.id}>
                      <td>
                        <strong>{formatDate(rec.date)}</strong>
                        <span className="subtext">
                          {new Date(rec.date).toLocaleDateString('en-US', { weekday: 'short' })}
                        </span>
                      </td>
                      {/* <td>{formatTimeOnly(dayInfo.firstIn)}</td>
                      <td>{formatTimeOnly(dayInfo.lastOut)}</td> */}
                      <td>{formatMinutes(rec.breakMinutes)}</td>
                      <td>
                        <strong>{formatMinutes(rec.workedMinutes)}</strong>
                      </td>
                      <td>
                        <span className={`badge ${badgeClass}`}>{label}</span>
                      </td>
                      <td>
                        {dayInfo.isLate ? (
                          <span className="late-badge">{dayInfo.displayText}</span>
                        ) : dayInfo.displayText === 'On Time' ? (
                          <span style={{ color: '#16845b', fontSize: '11px', fontWeight: 600 }}>
                            On Time
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>—</span>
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
                          onClick={() =>
                            setSelectedLogRecord({
                              ...rec,
                              firstIn: dayInfo.firstIn ?? null,
                              lastOut: dayInfo.lastOut ?? null,
                              isLate: dayInfo.isLate,
                              lateMinutes: dayInfo.lateMinutes,
                            })
                          }
                        >
                          <EyeIcon size={14} />
                          <span>View Logs</span>
                        </button>
                      </td>

                      <td>
                        {matchingReq ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            {matchingReq.status?.toLowerCase() === 'pending' ? (
                              <span
                                className="badge warning"
                                style={{ fontSize: '11px', padding: '3px 8px' }}
                                title="Correction request pending admin review"
                              >
                                Pending Review
                              </span>
                            ) : matchingReq.status?.toLowerCase() === 'approved' ? (
                              <span
                                className="badge green"
                                style={{ fontSize: '11px', padding: '3px 8px' }}
                                title={matchingReq.adminRemark || 'Correction Approved'}
                              >
                                Approved
                              </span>
                            ) : matchingReq.status?.toLowerCase() === 'rejected' ? (
                              <>
                                <span
                                  className="badge red"
                                  style={{ fontSize: '11px', padding: '3px 8px' }}
                                  title={matchingReq.adminRemark || 'Correction Rejected'}
                                >
                                  Rejected
                                </span>
                                <button
                                  type="button"
                                  className="secondary"
                                  style={{ padding: '2px 8px', fontSize: '11px' }}
                                  onClick={() => setCorrectionTargetRecord(rec)}
                                >
                                  Re-raise
                                </button>
                              </>
                            ) : (
                              <span className="badge" style={{ fontSize: '11px' }}>
                                {matchingReq.status}
                              </span>
                            )}
                          </div>
                        ) : (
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
                            onClick={() => setCorrectionTargetRecord(rec)}
                          >
                            <CorrectionIcon size={13} />
                            <span>Raise Request</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Raw punch logs popup modal */}
      {selectedLogRecord && (
        <PunchLogsModal
          attendance={{
            ...selectedLogRecord,
            employeeId: selectedLogRecord.employeeId || user.id,
            employeeName: selectedLogRecord.employeeName || user.fullName,
            employeeCode: selectedLogRecord.employeeCode || user.employeeCode,
          }}
          isEmployeeView={true}
          onClose={() => setSelectedLogRecord(null)}
        />
      )}

      {/* Punch Correction Request Modal */}
      {correctionTargetRecord && (
        <RaiseCorrectionModal
          attendance={correctionTargetRecord}
          user={user}
          onClose={() => setCorrectionTargetRecord(null)}
          onSuccess={(msg) => {
            setSuccess(msg)
            void loadMyAttendance()
          }}
        />
      )}

      {/* Punch Correction History Modal */}
      {showHistoryModal && (
        <EmployeeCorrectionHistoryModal
          requests={correctionRequests}
          onClose={() => setShowHistoryModal(false)}
          onRefresh={async () => {
            const reqs = await api.getMyCorrectionRequests(user.id).catch(() => [])
            setCorrectionRequests(reqs)
          }}
        />
      )}
    </div>
  )
}
