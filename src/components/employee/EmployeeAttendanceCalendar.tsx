import { useEffect, useState, useMemo } from 'react'
import type { Attendance, AttendanceCorrectionRequest, HolidayResponseDto, Punch, User } from '../../types/index.ts'
import {
  api,
  today,
  formatTimeOnly,
  formatMinutes,
  statusText,
} from '../../services/api.ts'
import {
  CalendarIcon,
  PunchIcon,
  AttendanceIcon,
  EyeIcon,
  CorrectionIcon,
  CloseIcon,
  CheckCircleIcon,
  AlertCircleIcon,
} from '../common/Icons.tsx'
import { PunchLogsModal } from '../common/PunchLogsModal.tsx'
import { RaiseCorrectionModal } from './RaiseCorrectionModal.tsx'
import { EmployeeCorrectionHistoryModal } from './EmployeeCorrectionHistoryModal.tsx'

interface EmployeeAttendanceCalendarProps {
  user: User
}

/**
 * Standardize date key to YYYY-MM-DD
 */
function getNormalizedDate(dateStr?: string | null): string {
  if (!dateStr) return ''
  return dateStr.includes('T') ? dateStr.split('T')[0] : dateStr
}

/**
 * For night shifts (e.g. 6 PM to 2 AM):
 * Punches between 12:00 AM (00:00) and 06:00 AM (05:59:59) in IST
 * belong to the previous calendar day's shift.
 */
function getShiftDateString(raw: string | undefined | null): string {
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
    if (istHour >= 0 && istHour < 6) {
      const prev = new Date(d.getTime() - 24 * 60 * 60 * 1000)
      return prev.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
    }
    return istDate
  }
  const match = String(raw).match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : ''
}

/**
 * Extract time ONLY without any date (e.g. "08:30 PM")
 */
function extractTimeOnly(raw: string | null | undefined): string {
  if (!raw) return '—'
  const clean = raw.trim()
  const timeMatch = clean.match(/^(\d{1,2}:\d{2}(?::\d{2})?\s*(?:AM|PM)?)$/i)
  if (timeMatch) return timeMatch[1]
  const formatted = formatTimeOnly(clean)
  if (formatted && formatted !== '—') {
    const match = formatted.match(/\d{1,2}:\d{2}\s*(?:AM|PM)/i)
    return match ? match[0] : formatted
  }
  return '—'
}

/**
 * Normalizes attendance records and raw punches, accounting for 6 PM - 2 AM night shift.
 */
function normalizeShiftAttendanceRecords(items: Attendance[], rawPunches: Punch[]): Attendance[] {
  // 1. Group punches by their night-shift date
  const punchesByShiftDate = new Map<string, Punch[]>()
  rawPunches.forEach((p) => {
    const rawTime = p.punchTimeUtc || (p as unknown as { punchTime?: string }).punchTime || ''
    const shiftDate = getShiftDateString(rawTime)
    if (!shiftDate) return
    if (!punchesByShiftDate.has(shiftDate)) {
      punchesByShiftDate.set(shiftDate, [])
    }
    punchesByShiftDate.get(shiftDate)!.push(p)
  })

  // Sort punches in each date
  punchesByShiftDate.forEach((list) => {
    list.sort((a, b) => {
      const tA = new Date(a.punchTimeUtc || (a as unknown as { punchTime?: string }).punchTime || '').getTime()
      const tB = new Date(b.punchTimeUtc || (b as unknown as { punchTime?: string }).punchTime || '').getTime()
      return tA - tB
    })
  })

  // 2. Index existing backend attendance records
  const dateMap = new Map<string, Attendance>()

  items.forEach((rec) => {
    const recDate = getNormalizedDate(rec.date)
    if (!recDate) return

    // If an attendance record has firstIn between 12:00 AM and 06:00 AM,
    // that punch actually belonged to the previous day's night shift
    if (rec.firstIn) {
      const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(rec.firstIn)
      const iso = hasTz ? rec.firstIn : (rec.firstIn.includes('T') ? `${rec.firstIn}Z` : rec.firstIn)
      const d = new Date(iso)
      if (!Number.isNaN(d.getTime())) {
        const istHour = parseInt(
          d.toLocaleTimeString('en-US', { timeZone: 'Asia/Kolkata', hour12: false, hour: '2-digit' }),
          10,
        )
        if (istHour >= 0 && istHour < 6) {
          const prevD = new Date(d.getTime() - 24 * 60 * 60 * 1000)
          const prevDateKey = prevD.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
          const prevRec = dateMap.get(prevDateKey)
          if (prevRec) {
            prevRec.lastOut = rec.firstIn
            prevRec.status = 'Present'
          }
          // Do not count this punch as start of current date
          return
        }
      }
    }

    dateMap.set(recDate, { ...rec })
  })

  // 3. Align and enrich dates that have punch records
  punchesByShiftDate.forEach((shiftPunches, shiftDate) => {
    const earliest = shiftPunches[0]
    const latest = shiftPunches.length > 1 ? shiftPunches[shiftPunches.length - 1] : null

    const earliestTime = earliest?.punchTimeUtc || (earliest as unknown as { punchTime?: string })?.punchTime
    const latestTime = latest
      ? latest.punchTimeUtc || (latest as unknown as { punchTime?: string })?.punchTime
      : null

    const existing = dateMap.get(shiftDate)
    if (existing) {
      if (!existing.firstIn && earliestTime) {
        existing.firstIn = earliestTime
      }
      if (latestTime) {
        existing.lastOut = latestTime
      }
      // If employee had punches spanning the night shift, mark Present
      if (shiftPunches.length >= 2) {
        const sLower = statusText(existing.status).toLowerCase()
        if (sLower.includes('miss') || sLower.includes('absent')) {
          existing.status = 'Present'
        }
      }
    } else {
      dateMap.set(shiftDate, {
        id: 0,
        employeeId: earliest.employeeId,
        employeeCode: '',
        employeeName: '',
        department: null,
        date: shiftDate,
        firstIn: earliestTime || null,
        lastOut: latestTime || null,
        workedMinutes: 0,
        breakMinutes: 0,
        status: 'Present',
        isLate: false,
        lateMinutes: 0,
        isEarlyExit: false,
        remarks: null,
      })
    }
  })

  return Array.from(dateMap.values())
}

export function EmployeeAttendanceCalendar({ user }: EmployeeAttendanceCalendarProps) {
  // Calendar Month State (Defaults to current month)
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [attendance, setAttendance] = useState<Attendance[]>([])
  const [punches, setPunches] = useState<Punch[]>([])
  const [holidays, setHolidays] = useState<HolidayResponseDto[]>([])
  const [correctionRequests, setCorrectionRequests] = useState<AttendanceCorrectionRequest[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Modals state
  const [selectedDayDetails, setSelectedDayDetails] = useState<{
    dateKey: string
    record?: Attendance
    isWeekend: boolean
    holiday?: HolidayResponseDto
    correctionRequest?: AttendanceCorrectionRequest
  } | null>(null)
  const [selectedPunchLogRecord, setSelectedPunchLogRecord] = useState<Attendance | null>(null)
  const [correctionTargetRecord, setCorrectionTargetRecord] = useState<Attendance | null>(null)
  const [showHistoryModal, setShowHistoryModal] = useState(false)

  // Current year & month values
  const currentYear = currentDate.getFullYear()
  const currentMonthIdx = currentDate.getMonth()

  // First & last day of visible month
  const startDateStr = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}-01`
  const lastDayOfMonth = new Date(currentYear, currentMonthIdx + 1, 0).getDate()
  const endDateStr = `${currentYear}-${String(currentMonthIdx + 1).padStart(2, '0')}-${String(lastDayOfMonth).padStart(2, '0')}`

  // Load attendance, holidays, punches and corrections for visible month
  const loadMonthData = async () => {
    setLoading(true)
    setError('')
    try {
      // 1. Fetch raw punches first
      let pLogs: Punch[] = []
      try {
        const rawP = await api.getMyPunchLogs()
        pLogs = Array.isArray(rawP) ? rawP : []
        setPunches(pLogs)
      } catch {
        setPunches([])
      }

      // 2. Fetch attendance records
      let items = await api.getMyAttendance(startDateStr, endDateStr).catch(() => [])
      if (!items || items.length === 0) {
        const res = await api.getAttendance(startDateStr, endDateStr, 1, 100, user.id).catch(() => null)
        items = res?.items || []
      }
      const rawNormalized: Attendance[] = (items || []).map((item) => ({
        ...item,
        employeeId:
          item.employeeId ||
          (item as unknown as { empId?: number; userId?: number }).empId ||
          (item as unknown as { empId?: number; userId?: number }).userId ||
          user.id,
        employeeName: item.employeeName || user.fullName,
        employeeCode: item.employeeCode || user.employeeCode,
      }))

      // Apply night shift normalization (merges 12 AM - 6 AM punches into prior day's shift)
      const adjustedAttendance = normalizeShiftAttendanceRecords(rawNormalized, pLogs)
      setAttendance(adjustedAttendance)

      // 3. Fetch correction requests
      try {
        const reqs = await api.getMyCorrectionRequests(user.id)
        setCorrectionRequests(Array.isArray(reqs) ? reqs : [])
      } catch {
        setCorrectionRequests([])
      }

      // 4. Fetch holidays
      try {
        const hols = await api.getHolidays(currentYear)
        setHolidays(Array.isArray(hols) ? hols : [])
      } catch {
        setHolidays([])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attendance records')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadMonthData()
  }, [currentYear, currentMonthIdx, user.id])

  // Month navigation helpers
  const handlePrevMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
  }

  const handleNextMonth = () => {
    setCurrentDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
  }

  const handleJumpToday = () => {
    setCurrentDate(new Date())
  }

  // TODAY'S STATISTICS (3 Boxes above page)
  const todayDateStr = today()
  const todayRecord = attendance.find((a) => getNormalizedDate(a.date) === todayDateStr)

  // Find today's punches by night-shift date
  const todayPunches = punches.filter((p) => {
    const raw = p.punchTimeUtc || (p as unknown as { punchTime?: string }).punchTime || ''
    return getShiftDateString(raw) === todayDateStr
  })
  todayPunches.sort((a, b) => {
    const tA = new Date(a.punchTimeUtc || (a as unknown as { punchTime?: string }).punchTime || '').getTime()
    const tB = new Date(b.punchTimeUtc || (b as unknown as { punchTime?: string }).punchTime || '').getTime()
    return tA - tB
  })

  // 1. Today Total Present Time (MUST INCLUDE BREAK TIME)
  const todayTotalMinutes = (todayRecord?.workedMinutes || 0) + (todayRecord?.breakMinutes || 0)
  const todayPresentTimeDisplay = todayTotalMinutes > 0
    ? formatMinutes(todayTotalMinutes)
    : todayPunches.length >= 2
    ? formatMinutes(
        Math.round(
          (new Date(todayPunches[todayPunches.length - 1].punchTimeUtc).getTime() -
            new Date(todayPunches[0].punchTimeUtc).getTime()) /
            (1000 * 60),
        ),
      )
    : '0h 0m'

  // 2. Today Total In Time (ONLY TIME, NEVER DATE)
  // const todayInTimeDisplay = todayRecord?.firstIn
  //   ? extractTimeOnly(todayRecord.firstIn)
  //   : todayPunches.length > 0
  //   ? extractTimeOnly(todayPunches[0].punchTimeUtc)
  //   : '—'

// 2. Today Total In Time (combined IN-OUT duration, excluding breaks)
const todayTotalInMinutes = (() => {
  const sortedPunches = [...todayPunches].sort(
    (a, b) =>
      new Date(a.punchTimeUtc).getTime() -
      new Date(b.punchTimeUtc).getTime()
  )

  let totalMinutes = 0
  let inTime: number | null = null

  for (const punch of sortedPunches) {
    const punchTime = new Date(punch.punchTimeUtc).getTime()

    if (punch.punchType.toUpperCase() === 'IN') {
      // Start a working session only if one isn't already open.
      if (inTime === null) {
        inTime = punchTime
      }
    } else if (
      punch.punchType.toUpperCase() === 'OUT' &&
      inTime !== null
    ) {
      // Add completed working session.
      totalMinutes += Math.floor((punchTime - inTime) / 60000)
      inTime = null
    }
  }

  return totalMinutes
})()

const todayInTimeDisplay =
  todayTotalInMinutes > 0
    ? `${Math.floor(todayTotalInMinutes / 60)}h ${todayTotalInMinutes % 60}m`
    : '0h 0m'


  // 3. Today Total Break Time
  const todayBreakTimeDisplay = todayRecord?.breakMinutes
    ? formatMinutes(todayRecord.breakMinutes)
    : '0m'

  // Lookups for calendar days
  const attendanceMap = useMemo(() => {
    const map = new Map<string, Attendance>()
    attendance.forEach((rec) => {
      const key = getNormalizedDate(rec.date)
      if (key) map.set(key, rec)
    })
    return map
  }, [attendance])

  const holidaysMap = useMemo(() => {
    const map = new Map<string, HolidayResponseDto>()
    holidays.forEach((h) => {
      const key = getNormalizedDate(h.date)
      if (key) map.set(key, h)
    })
    return map
  }, [holidays])

  const correctionsMap = useMemo(() => {
    const map = new Map<string, AttendanceCorrectionRequest>()
    correctionRequests.forEach((cr) => {
      const key = getNormalizedDate(cr.date)
      if (key) map.set(key, cr)
    })
    return map
  }, [correctionRequests])

  // USA CALENDAR GENERATION (Starts on Sunday)
  const calendarDays = useMemo(() => {
    const year = currentYear
    const month = currentMonthIdx
    const firstDayOfWeek = new Date(year, month, 1).getDay() // 0 = Sunday, 1 = Monday, ... 6 = Saturday
    const numDays = new Date(year, month + 1, 0).getDate()
    const prevMonthDays = new Date(year, month, 0).getDate()

    const days: Array<{
      dateKey: string
      dayNumber: number
      isCurrentMonth: boolean
      isToday: boolean
      isWeekend: boolean
    }> = []

    // Previous month filler days (leading to Sunday)
    for (let i = firstDayOfWeek - 1; i >= 0; i--) {
      const dayNum = prevMonthDays - i
      const prevMonth = month === 0 ? 11 : month - 1
      const prevYear = month === 0 ? year - 1 : year
      const dKey = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
      const dayOfWeek = new Date(prevYear, prevMonth, dayNum).getDay()
      days.push({
        dateKey: dKey,
        dayNumber: dayNum,
        isCurrentMonth: false,
        isToday: dKey === todayDateStr,
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      })
    }

    // Current month days
    for (let dayNum = 1; dayNum <= numDays; dayNum++) {
      const dKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`
      const dayOfWeek = new Date(year, month, dayNum).getDay()
      days.push({
        dateKey: dKey,
        dayNumber: dayNum,
        isCurrentMonth: true,
        isToday: dKey === todayDateStr,
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      })
    }

    // Next month filler days to complete trailing 7-column rows
    const totalFilled = days.length
    const remaining = (7 - (totalFilled % 7)) % 7
    for (let i = 1; i <= remaining; i++) {
      const nextMonth = month === 11 ? 0 : month + 1
      const nextYear = month === 11 ? year + 1 : year
      const dKey = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`
      const dayOfWeek = new Date(nextYear, nextMonth, i).getDay()
      days.push({
        dateKey: dKey,
        dayNumber: i,
        isCurrentMonth: false,
        isToday: dKey === todayDateStr,
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      })
    }

    return days
  }, [currentYear, currentMonthIdx, todayDateStr])

  // Helper to resolve daily status presentation (accurately distinguishing Week Off from Present)
  const resolveDayPresentation = (
    dateKey: string,
    isWeekend: boolean,
    rec?: Attendance,
    holiday?: HolidayResponseDto,
  ) => {
    if (holiday) {
      return {
        label: holiday.title || 'Holiday',
        badgeClass: 'badge-holiday',
        color: '#0f766e',
        bgColor: '#ccfbf1',
      }
    }

    if (rec) {
      const rawText = statusText(rec.status).toLowerCase()

      // Week Off check
      if (
        rawText.includes('week') ||
        rawText.includes('off') ||
        rec.status === 6 ||
        String(rec.status) === '6' ||
        String(rec.status).toLowerCase() === 'weeklyoff'
      ) {
        return {
          label: 'Week Off',
          badgeClass: 'badge-weekend',
          color: '#64748b',
          bgColor: '#f1f5f9',
        }
      }

      // Holiday check
      if (rawText.includes('holiday') || rec.status === 5 || String(rec.status) === '5') {
        return {
          label: 'Holiday',
          badgeClass: 'badge-holiday',
          color: '#0f766e',
          bgColor: '#ccfbf1',
        }
      }

      // Half Day check
      if (rawText.includes('half') || rec.status === 3 || String(rec.status) === '3') {
        return {
          label: 'Half Day',
          badgeClass: 'badge-halfday',
          color: '#b45309',
          bgColor: '#fef3c7',
        }
      }

      // On Leave check
      if (rawText.includes('leave') || rec.status === 4 || String(rec.status) === '4') {
        return {
          label: 'On Leave',
          badgeClass: 'badge-leave',
          color: '#6d28d9',
          bgColor: '#ede9fe',
        }
      }

      // Missed Punch check
      if (rawText.includes('miss') || rawText.includes('incomplet') || rec.status === 7 || String(rec.status) === '7') {
        return {
          label: 'Missed Punch',
          badgeClass: 'badge-missed',
          color: '#ea580c',
          bgColor: '#ffedd5',
        }
      }

      // Absent check
      if (rawText.includes('absent') || rec.status === 2 || String(rec.status) === '2') {
        return {
          label: 'Absent',
          badgeClass: 'badge-absent',
          color: '#dc2626',
          bgColor: '#fee2e2',
        }
      }

      // Present / Full Day check
      if (rawText.includes('present') || rec.status === 1 || String(rec.status) === '1') {
        return {
          label: 'Full Day',
          badgeClass: 'badge-present',
          color: '#15803d',
          bgColor: '#dcfce7',
        }
      }

      return {
        label: statusText(rec.status),
        badgeClass: 'badge-default',
        color: '#475569',
        bgColor: '#f1f5f9',
      }
    }

    if (isWeekend) {
      return {
        label: 'Week Off',
        badgeClass: 'badge-weekend',
        color: '#64748b',
        bgColor: '#f1f5f9',
      }
    }

    // Past weekday with no attendance record
    if (dateKey < todayDateStr) {
      return {
        label: 'Absent',
        badgeClass: 'badge-absent',
        color: '#dc2626',
        bgColor: '#fee2e2',
      }
    }

    // Future day
    return null
  }

  return (
    <div className="section-container">
      {/* SUCCESS & ERROR ALERTS */}
      {success && (
        <div className="alert success" style={{ marginBottom: '16px' }}>
          <CheckCircleIcon size={16} />
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess('')}>
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="alert error" style={{ marginBottom: '16px' }}>
          <AlertCircleIcon size={16} />
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}

      {/* TOP 3 STATISTIC BOXES */}
      <div
        className="stats"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          gap: '18px',
          marginBottom: '24px',
        }}
      >
        {/* Box 1: Today Total Present Time (includes break time) */}
        <div
          className="stat-card"
          style={{
            borderLeft: '4px solid #10b981',
            background: '#ffffff',
            boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
              Today Total Present Time
            </span>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: '#dcfce7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#15803d',
              }}
            >
              <PunchIcon size={18} />
            </div>
          </div>
          <strong style={{ fontSize: '28px', color: '#047857', margin: '12px 0 6px', display: 'block' }}>
            {todayPresentTimeDisplay}
          </strong>
          <small style={{ color: '#64748b', fontSize: '12px' }}>
            Total duration today (including break intervals)
          </small>
        </div>

        {/* Box 2: Total In Time (TIME ONLY) */}
        <div
          className="stat-card"
          style={{
            borderLeft: '4px solid #0284c7',
            background: '#ffffff',
            boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
              Total In Time
            </span>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: '#e0f2fe',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#0284c7',
              }}
            >
              <AttendanceIcon size={18} />
            </div>
          </div>
          <strong style={{ fontSize: '28px', color: '#0369a1', margin: '12px 0 6px', display: 'block' }}>
            {todayInTimeDisplay}
          </strong>
          <small style={{ color: '#64748b', fontSize: '12px' }}>
           Total completed working time 
          </small>
        </div>

        {/* Box 3: Total Break Time */}
        <div
          className="stat-card"
          style={{
            borderLeft: '4px solid #f59e0b',
            background: '#ffffff',
            boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', color: '#64748b', fontWeight: 600 }}>
              Total Break Time
            </span>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                background: '#fef3c7',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#b45309',
              }}
            >
              <CalendarIcon size={18} />
            </div>
          </div>
          <strong style={{ fontSize: '28px', color: '#b45309', margin: '12px 0 6px', display: 'block' }}>
            {todayBreakTimeDisplay}
          </strong>
          <small style={{ color: '#64748b', fontSize: '12px' }}>
            Total interval & break minutes taken today
          </small>
        </div>
      </div>

      {/* USA MONTHLY ATTENDANCE CALENDAR PANEL */}
      <section className="panel" style={{ padding: '24px' }}>
        {/* Calendar Controls & Month Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '20px',
            borderBottom: '1px solid #f1f5f9',
            paddingBottom: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '22px', fontWeight: 700, color: '#0f172a' }}>
                {currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                USA Standard Monthly Attendance & Biometric Activity View
              </p>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className="secondary"
                onClick={handlePrevMonth}
                style={{ padding: '6px 12px', fontSize: '14px', fontWeight: 'bold' }}
                title="Previous Month"
              >
                ‹
              </button>
              <button
                type="button"
                className="secondary"
                onClick={handleJumpToday}
                style={{ padding: '6px 14px', fontSize: '12px' }}
              >
                Today
              </button>
              <button
                type="button"
                className="secondary"
                onClick={handleNextMonth}
                style={{ padding: '6px 12px', fontSize: '14px', fontWeight: 'bold' }}
                title="Next Month"
              >
                ›
              </button>
            </div>
          </div>

          {/* Quick Actions & Legend */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="secondary"
              onClick={() => setShowHistoryModal(true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px' }}
            >
              <CorrectionIcon size={14} />
              <span>Correction Requests ({correctionRequests.length})</span>
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => void loadMonthData()}
              disabled={loading}
              style={{ fontSize: '12px' }}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Legend Indicators */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '16px',
            fontSize: '12px',
            color: '#475569',
            marginBottom: '16px',
            background: '#f8fafc',
            padding: '8px 14px',
            borderRadius: '8px',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#10b981' }} />
            Full Day (Present)
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#f59e0b' }} />
            Half Day
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#8b5cf6' }} />
            On Leave
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ef4444' }} />
             Missed Punch
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#0d9488' }} />
            Holiday
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#94a3b8' }} />
            Week Off
          </span>
        </div>

        {/* USA CALENDAR GRID: Starts on Sunday */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
            gap: '8px',
          }}
        >
          {/* Weekday Headers (USA convention: Sun - Sat) */}
          {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((wDay, idx) => {
            const isWknd = idx === 0 || idx === 6
            return (
              <div
                key={wDay}
                style={{
                  textAlign: 'center',
                  padding: '8px 0',
                  fontWeight: 700,
                  fontSize: '12px',
                  color: isWknd ? '#94a3b8' : '#334155',
                  background: isWknd ? '#f8fafc' : '#f1f5f9',
                  borderRadius: '6px',
                }}
              >
                {wDay}
              </div>
            )
          })}

          {/* Calendar Day Cells */}
          {calendarDays.map((d) => {
            const record = attendanceMap.get(d.dateKey)
            const holiday = holidaysMap.get(d.dateKey)
            const correction = correctionsMap.get(d.dateKey)
            const presentation = resolveDayPresentation(d.dateKey, d.isWeekend, record, holiday)

            return (
              <div
                key={d.dateKey}
                onClick={() => {
                  setSelectedDayDetails({
                    dateKey: d.dateKey,
                    record,
                    isWeekend: d.isWeekend,
                    holiday,
                    correctionRequest: correction,
                  })
                }}
                style={{
                  minHeight: '108px',
                  border: d.isToday ? '2px solid #2563eb' : '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '8px',
                  background: d.isCurrentMonth
                    ? d.isToday
                      ? '#eff6ff'
                      : '#ffffff'
                    : '#f8fafc',
                  opacity: d.isCurrentMonth ? 1 : 0.45,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: d.isToday ? '0 0 0 1px #bfdbfe' : 'none',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = '#3b82f6'
                  e.currentTarget.style.transform = 'translateY(-1px)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = d.isToday ? '#2563eb' : '#e2e8f0'
                  e.currentTarget.style.transform = 'none'
                }}
              >
                {/* Top Row: Date Number & Badges */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span
                    style={{
                      fontSize: '13px',
                      fontWeight: d.isToday ? 700 : 600,
                      color: d.isToday ? '#1d4ed8' : '#1e293b',
                      width: '24px',
                      height: '24px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '50%',
                      background: d.isToday ? '#dbeafe' : 'transparent',
                    }}
                  >
                    {d.dayNumber}
                  </span>

                  {/* Correction Status Badge if any */}
                  {correction && (
                    <span
                      style={{
                        fontSize: '9px',
                        padding: '1px 5px',
                        borderRadius: '4px',
                        fontWeight: 600,
                        background:
                          correction.status?.toLowerCase() === 'approved'
                            ? '#dcfce7'
                            : correction.status?.toLowerCase() === 'rejected'
                            ? '#fee2e2'
                            : '#fef3c7',
                        color:
                          correction.status?.toLowerCase() === 'approved'
                            ? '#166534'
                            : correction.status?.toLowerCase() === 'rejected'
                            ? '#991b1b'
                            : '#92400e',
                      }}
                      title={`Correction Request: ${correction.status}`}
                    >
                      {correction.status}
                    </span>
                  )}
                </div>

                {/* Middle: Attendance Status Badge */}
                <div style={{ margin: '4px 0' }}>
                  {presentation ? (
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '2px 6px',
                        borderRadius: '4px',
                        color: presentation.color,
                        background: presentation.bgColor,
                        display: 'inline-block',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        maxWidth: '100%',
                      }}
                    >
                      {presentation.label}
                    </div>
                  ) : (
                    <div style={{ height: '18px' }} />
                  )}
                </div>

                {/* Bottom Row: In / Out time snippet or duration */}
                <div style={{ fontSize: '10px', color: '#64748b', lineHeight: 1.2 }}>
                  {presentation?.label === 'Week Off' ? (
                    <span style={{ color: '#94a3b8', fontWeight: 500 }}>Week Off</span>
                  ) : record?.firstIn ? (
                    <div>
                      <span>In: {extractTimeOnly(record.firstIn)}</span>
                      {record.lastOut && (
                        <span style={{ display: 'block', color: '#0f172a' }}>
                          Out: {extractTimeOnly(record.lastOut)}
                        </span>
                      )}
                    </div>
                  ) : record?.workedMinutes ? (
                    <span>Worked: {formatMinutes(record.workedMinutes)}</span>
                  ) : d.isWeekend ? (
                    <span style={{ color: '#94a3b8' }}>Week Off</span>
                  ) : (
                    <span style={{ color: '#cbd5e1' }}>—</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* POPUP MODAL: Selected Day Details (Centered overlay directly over the calendar) */}
      {selectedDayDetails && (
        <div className="modal-backdrop" onClick={() => setSelectedDayDetails(null)}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '520px', width: '92%' }}
          >
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>
                  Attendance Details
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                  {new Date(selectedDayDetails.dateKey + 'T00:00:00').toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </p>
              </div>
              <button
                type="button"
                className="close-btn"
                onClick={() => setSelectedDayDetails(null)}
              >
                <CloseIcon size={16} />
              </button>
            </div>

            {/* Attendance Summary Grid */}
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '14px',
                margin: '16px 0',
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '12px',
                fontSize: '13px',
              }}
            >
              <div>
                <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>
                  ATTENDANCE STATUS
                </span>
                {selectedDayDetails.holiday ? (
                  <strong style={{ color: '#0f766e' }}>Holiday ({selectedDayDetails.holiday.title})</strong>
                ) : selectedDayDetails.record ? (
                  <strong style={{ color: '#0f172a' }}>{statusText(selectedDayDetails.record.status)}</strong>
                ) : selectedDayDetails.isWeekend ? (
                  <span style={{ color: '#64748b' }}>Week Off</span>
                ) : selectedDayDetails.dateKey < todayDateStr ? (
                  <strong style={{ color: '#dc2626' }}>Absent</strong>
                ) : (
                  <span style={{ color: '#94a3b8' }}>Upcoming</span>
                )}
              </div>

              <div>
                <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>
                  TOTAL PRESENT TIME
                </span>
                <strong>
                  {formatMinutes(
                    (selectedDayDetails.record?.workedMinutes || 0) +
                      (selectedDayDetails.record?.breakMinutes || 0),
                  )}
                </strong>
              </div>

              <div>
                <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>
                  IN TIME
                </span>
                <strong>{extractTimeOnly(selectedDayDetails.record?.firstIn)}</strong>
              </div>

              <div>
                <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>
                  OUT TIME
                </span>
                <strong>{extractTimeOnly(selectedDayDetails.record?.lastOut)}</strong>
              </div>

              <div>
                <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>
                  TOTAL BREAK
                </span>
                <strong>{formatMinutes(selectedDayDetails.record?.breakMinutes)}</strong>
              </div>

              <div>
                <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>
                  ARRIVAL TIMING
                </span>
                {selectedDayDetails.record?.isLate ? (
                  <span style={{ color: '#b45309', fontWeight: 600 }}>
                    Late ({selectedDayDetails.record.lateMinutes}m)
                  </span>
                ) : selectedDayDetails.record?.firstIn ? (
                  <span style={{ color: '#16a34a', fontWeight: 600 }}>On Time</span>
                ) : (
                  <span>—</span>
                )}
              </div>
            </div>

            {/* CORRECTION STATUS SECTION IF ALREADY RAISED */}
            {selectedDayDetails.correctionRequest && (
              <div
                style={{
                  background: '#fefce8',
                  border: '1px solid #fef08a',
                  borderRadius: '8px',
                  padding: '12px 14px',
                  marginBottom: '16px',
                  fontSize: '12px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>Correction Request:</strong>
                  <span
                    style={{
                      padding: '2px 8px',
                      borderRadius: '4px',
                      fontWeight: 600,
                      background:
                        selectedDayDetails.correctionRequest.status?.toLowerCase() === 'approved'
                          ? '#dcfce7'
                          : selectedDayDetails.correctionRequest.status?.toLowerCase() === 'rejected'
                          ? '#fee2e2'
                          : '#fef3c7',
                      color:
                        selectedDayDetails.correctionRequest.status?.toLowerCase() === 'approved'
                          ? '#166534'
                          : selectedDayDetails.correctionRequest.status?.toLowerCase() === 'rejected'
                          ? '#991b1b'
                          : '#92400e',
                    }}
                  >
                    {selectedDayDetails.correctionRequest.status}
                  </span>
                </div>
                <p style={{ margin: '6px 0 4px', color: '#334155' }}>
                  <strong>Reason:</strong> {selectedDayDetails.correctionRequest.reason}
                </p>
                {selectedDayDetails.correctionRequest.adminRemark && (
                  <p style={{ margin: 0, color: '#0f172a' }}>
                    <strong>Admin Remark:</strong> {selectedDayDetails.correctionRequest.adminRemark}
                  </p>
                )}
              </div>
            )}

            {/* ACTION BUTTONS (View Logs & Raise Request) */}
            <div
              style={{
                display: 'flex',
                gap: '10px',
                justifyContent: 'flex-end',
                flexWrap: 'wrap',
                marginTop: '16px',
                paddingTop: '12px',
                borderTop: '1px solid #e2e8f0',
              }}
            >
              {/* Button: View Raw Biometric Logs */}
              <button
                type="button"
                className="secondary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                onClick={() => {
                  const dummyAtt: Attendance = selectedDayDetails.record || {
                    id: 0,
                    employeeId: user.id,
                    employeeCode: user.employeeCode,
                    employeeName: user.fullName,
                    department: user.department || null,
                    date: selectedDayDetails.dateKey,
                    firstIn: null,
                    lastOut: null,
                    workedMinutes: 0,
                    breakMinutes: 0,
                    status: 1,
                    isLate: false,
                    lateMinutes: 0,
                    isEarlyExit: false,
                    remarks: null,
                  }
                  setSelectedPunchLogRecord(dummyAtt)
                  setSelectedDayDetails(null)
                }}
              >
                <EyeIcon size={14} />
                <span>View Biometric Logs</span>
              </button>

              {/* Button: Raise Correction Request */}
              {selectedDayDetails.correctionRequest?.status?.toLowerCase() === 'rejected' ||
              !selectedDayDetails.correctionRequest ? (
                <button
                  type="button"
                  className="primary"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => {
                    const dummyAtt: Attendance = selectedDayDetails.record || {
                      id: 0,
                      employeeId: user.id,
                      employeeCode: user.employeeCode,
                      employeeName: user.fullName,
                      department: user.department || null,
                      date: selectedDayDetails.dateKey,
                      firstIn: null,
                      lastOut: null,
                      workedMinutes: 0,
                      breakMinutes: 0,
                      status: 2,
                      isLate: false,
                      lateMinutes: 0,
                      isEarlyExit: false,
                      remarks: null,
                    }
                    setCorrectionTargetRecord(dummyAtt)
                    setSelectedDayDetails(null)
                  }}
                >
                  <CorrectionIcon size={14} />
                  <span>
                    {selectedDayDetails.correctionRequest ? 'Re-raise Correction' : 'Raise Correction Request'}
                  </span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* RAW PUNCH LOGS MODAL */}
      {selectedPunchLogRecord && (
        <PunchLogsModal
          attendance={{
            ...selectedPunchLogRecord,
            employeeId: selectedPunchLogRecord.employeeId || user.id,
            employeeName: selectedPunchLogRecord.employeeName || user.fullName,
            employeeCode: selectedPunchLogRecord.employeeCode || user.employeeCode,
          }}
          isEmployeeView={true}
          onClose={() => setSelectedPunchLogRecord(null)}
        />
      )}

      {/* RAISE PUNCH CORRECTION MODAL */}
      {correctionTargetRecord && (
        <RaiseCorrectionModal
          attendance={correctionTargetRecord}
          user={user}
          onClose={() => setCorrectionTargetRecord(null)}
          onSuccess={(msg) => {
            setSuccess(msg)
            void loadMonthData()
          }}
        />
      )}

      {/* EMPLOYEE CORRECTION HISTORY MODAL */}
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
