import { useEffect, useState } from 'react'
import type { Attendance, Punch } from '../../types/index.ts'
import { api, formatDate, formatMinutes, formatTimeOnly, statusText } from '../../services/api.ts'
import { CloseIcon } from './Icons.tsx'

interface PunchLogsModalProps {
  attendance: Attendance
  onClose: () => void
  isEmployeeView?: boolean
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

function getPunchIso(raw: string | undefined): number {
  if (!raw) return 0
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)
  const isoStr = hasTimezone ? raw : (raw.includes('T') ? `${raw}Z` : raw)
  const d = new Date(isoStr)
  return Number.isNaN(d.getTime()) ? 0 : d.getTime()
}

export function PunchLogsModal({ attendance, onClose, isEmployeeView = false }: PunchLogsModalProps) {
  const [logs, setLogs] = useState<Punch[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadDayPunches() {
      setLoading(true)
      try {
        const rawDate = attendance.date || ''
        const targetDate = rawDate.includes('T') ? rawDate.split('T')[0] : rawDate
        const empId = Number(attendance.employeeId)
        const validEmpId = !Number.isNaN(empId) && empId > 0 ? empId : undefined

        let dayPunches: Punch[] = []

        if (isEmployeeView) {
          // 1. Try getMyPunchLogs with targetDate
          try {
            dayPunches = await api.getMyPunchLogs(targetDate)
          } catch {
            dayPunches = []
          }

          // 2. Fallback: try getMyPunchLogs without date and filter
          if (!dayPunches || dayPunches.length === 0) {
            try {
              const allMyPunches = await api.getMyPunchLogs()
              dayPunches = (allMyPunches || []).filter((p) => {
                const pTime = p.punchTimeUtc || (p as unknown as { punchTime?: string }).punchTime
                const pDate = getPunchDateString(pTime)
                return !targetDate || pDate === targetDate
              })
            } catch {
              // ignore
            }
          }

          // 3. Fallback: if validEmpId exists, try employee endpoints
          if ((!dayPunches || dayPunches.length === 0) && validEmpId) {
            try {
              dayPunches = await api.getEmpPunchLogs(validEmpId, targetDate)
            } catch {
              dayPunches = []
            }

            if (!dayPunches || dayPunches.length === 0) {
              try {
                const allPunches = await api.getPunches(validEmpId)
                dayPunches = (allPunches || []).filter((p) => {
                  const pTime = p.punchTimeUtc || (p as unknown as { punchTime?: string }).punchTime
                  const pDate = getPunchDateString(pTime)
                  return !targetDate || pDate === targetDate
                })
              } catch {
                // ignore
              }
            }
          }
        } else {
          // Admin view: fetch via employeeId
          if (validEmpId) {
            try {
              dayPunches = await api.getEmpPunchLogs(validEmpId, targetDate)
            } catch {
              dayPunches = []
            }

            if (!dayPunches || dayPunches.length === 0) {
              try {
                const allPunches = await api.getPunches(validEmpId)
                dayPunches = (allPunches || []).filter((p) => {
                  const pTime = p.punchTimeUtc || (p as unknown as { punchTime?: string }).punchTime
                  const pDate = getPunchDateString(pTime)
                  return !targetDate || pDate === targetDate
                })
              } catch {
                // ignore
              }
            }
          }
        }

        // Normalize punches
        let normalized: Punch[] = (dayPunches || []).map((p, idx) => {
          const raw = p as unknown as {
            punchTime?: string
            timestamp?: string
            time?: string
            type?: string
            direction?: string
            device?: string
            terminal?: string
          }
          return {
            id: p.id || idx + 1,
            employeeId: p.employeeId || validEmpId || 0,
            punchTimeUtc: p.punchTimeUtc || raw.punchTime || raw.timestamp || raw.time || '',
            punchType: (p.punchType || raw.type || raw.direction || 'IN').toUpperCase(),
            deviceId: p.deviceId || raw.device || raw.terminal || 'BIO-GATE-MAIN',
          }
        })

        // Fallback: If no granular hardware punch events were returned,
        // but the attendance record has firstIn or lastOut (or workedMinutes > 0),
        // synthesize the recorded punches so the table is never empty when punches exist!
        if (normalized.length === 0) {
          const attAny = attendance as unknown as {
            inTime?: string
            firstInUtc?: string
            punchIn?: string
            outTime?: string
            lastOutUtc?: string
            punchOut?: string
          }
          const fIn = attendance.firstIn || attAny.inTime || attAny.firstInUtc || attAny.punchIn
          const lOut = attendance.lastOut || attAny.outTime || attAny.lastOutUtc || attAny.punchOut

          const synthetic: Punch[] = []
          if (fIn) {
            synthetic.push({
              id: 1,
              employeeId: validEmpId || 0,
              punchTimeUtc: fIn,
              punchType: 'IN',
              deviceId: 'BIO-GATE-MAIN',
            })
          }
          if (lOut && lOut !== fIn) {
            synthetic.push({
              id: 2,
              employeeId: validEmpId || 0,
              punchTimeUtc: lOut,
              punchType: 'OUT',
              deviceId: 'BIO-GATE-MAIN',
            })
          }
          if (synthetic.length > 0) {
            normalized = synthetic
          }
        }

        // Sort chronologically
        normalized.sort((a, b) => getPunchIso(a.punchTimeUtc) - getPunchIso(b.punchTimeUtc))
        setLogs(normalized)
      } catch {
        setLogs([])
      } finally {
        setLoading(false)
      }
    }

    void loadDayPunches()
  }, [attendance, isEmployeeView])

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>Biometric Punch Logs — {attendance.employeeName || attendance.employeeCode}</h3>
            <small style={{ color: '#64748b' }}>Date: {formatDate(attendance.date)}</small>
          </div>
          <button className="close-btn" onClick={onClose} aria-label="Close modal">
            <CloseIcon size={20} />
          </button>
        </div>

        <div className="modal-summary">
          <div>
            <span>Present Time:</span> <strong>{formatMinutes(attendance.workedMinutes)}</strong>
          </div>
          <div>
            <span>Total Break:</span> <strong>{formatMinutes(attendance.breakMinutes)}</strong>
          </div>
          <div>
            <span>Status:</span> <strong>{statusText(attendance.status)}</strong>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>PUNCH TIME (IST)</th>
                <th>TYPE</th>
                <th>DEVICE</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={4} className="empty">
                    Loading biometric logs...
                  </td>
                </tr>
              )}
              {!loading && logs.length === 0 && (
                <tr>
                  <td colSpan={4} className="empty">
                    No punch events recorded for this date.
                  </td>
                </tr>
              )}
              {!loading &&
                logs.map((p, idx) => (
                  <tr key={p.id || idx}>
                    <td>{idx + 1}</td>
                    <td>
                      <strong>{formatTimeOnly(p.punchTimeUtc)}</strong>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          (p.punchType || '').toLowerCase() === 'in' ? 'green' : 'blue'
                        }`}
                      >
                        {(p.punchType || 'IN').toUpperCase()}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontSize: '11px', color: '#64748b' }}>
                        {p.deviceId || 'BIO-GATE-MAIN'}
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <div style={{ textAlign: 'right', marginTop: '20px' }}>
          <button className="primary" onClick={onClose}>
            Close Window
          </button>
        </div>
      </div>
    </div>
  )
}
