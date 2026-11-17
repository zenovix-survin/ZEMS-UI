export function today(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return '0h 0m'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${h}h ${m}m`
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr
  const parts = cleanDate.split('-')
  if (parts.length === 3) {
    const y = parseInt(parts[0], 10)
    const m = parseInt(parts[1], 10) - 1
    const d = parseInt(parts[2], 10)
    const dateObj = new Date(y, m, d)
    if (!isNaN(dateObj.getTime())) {
      return dateObj.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    }
  }

  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatTimeOnly(utcDateStr: string | null | undefined): string {
  if (!utcDateStr) return '—'
  try {
    const isIso = utcDateStr.includes('T') || utcDateStr.includes('Z')
    const parseable = isIso && !utcDateStr.endsWith('Z') ? `${utcDateStr}Z` : utcDateStr
    const d = new Date(parseable)
    if (isNaN(d.getTime())) return utcDateStr
    return d.toLocaleTimeString('en-US', {
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true,
    })
  } catch {
    return utcDateStr
  }
}

export function statusText(status: number | string): string {
  if (typeof status === 'string') {
    const sLower = status.toLowerCase()
    if (sLower.includes('present')) return 'Present'
    if (sLower.includes('absent')) return 'Absent'
    if (sLower.includes('leave')) return 'On Leave'
    if (sLower.includes('half')) return 'Half Day'
    if (sLower.includes('miss')) return 'Missed Punch'
    if (sLower.includes('holiday')) return 'Holiday'
    if (sLower.includes('week') || sLower.includes('off')) return 'Week Off'
    return status
  }

  switch (status) {
    case 1:
      return 'Present'
    case 2:
      return 'Absent'
    case 3:
      return 'Half Day'
    case 4:
      return 'Week Off'
    case 5:
      return 'Holiday'
    case 6:
      return 'On Leave'
    case 7:
      return 'Missed Punch'
    default:
      return 'Unknown'
  }
}

export function generateDefaultPassword(code: string): string {
  const clean = (code || 'emp').trim()
  const capitalized = clean.charAt(0).toUpperCase() + clean.slice(1).toLowerCase()
  return `${capitalized}@123`
}

export function formatDateTime(utcDateStr: string | null | undefined): string {
  if (!utcDateStr) return '—'
  try {
    const isIso = utcDateStr.includes('T') || utcDateStr.includes('Z')
    const parseable = isIso && !utcDateStr.endsWith('Z') ? `${utcDateStr}Z` : utcDateStr
    const d = new Date(parseable)
    if (isNaN(d.getTime())) return utcDateStr
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
  } catch {
    return utcDateStr
  }
}

export function formatDurationSeconds(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return '0s'
  const mins = Math.floor(seconds / 60)
  const secs = Math.round(seconds % 60)
  if (mins === 0) return `${secs}s`
  if (secs === 0) return `${mins}m`
  return `${mins}m ${secs}s`
}

export function mapTypingMode(mode: string | number | undefined): string {
  if (mode === 1 || mode === '1' || mode === 'Easy') return 'Easy'
  if (mode === 2 || mode === '2' || mode === 'Medium') return 'Medium'
  if (mode === 3 || mode === '3' || mode === 'Hard') return 'Hard'
  if (mode === 4 || mode === '4' || mode === 'Final') return 'Final'
  return String(mode || 'Easy')
}

