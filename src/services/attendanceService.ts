import type { Attendance, AttendanceResult } from '../types/index.ts'
import { request } from './httpClient.ts'
import { today } from '../utils/formatters.ts'
import { extractDepartmentsFromAttendance } from './storage/employeeStore.ts'

export const attendanceService = {
  getAttendance: async (
    from: string,
    to: string,
    page = 1,
    pageSize = 20,
    employeeId?: number,
  ): Promise<AttendanceResult> => {
    const params = new URLSearchParams({
      from,
      to,
      page: String(page),
      pageSize: String(pageSize),
    })
    if (employeeId) {
      params.set('employeeId', String(employeeId))
    }

    const res = await request<AttendanceResult>(`/api/Attendance?${params.toString()}`)
    if (res && Array.isArray(res.items)) {
      extractDepartmentsFromAttendance(res.items)
    }
    return res
  },

  getMyAttendance: async (from?: string, to?: string): Promise<Attendance[]> => {
    const params = new URLSearchParams()
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    const qs = params.toString() ? `?${params.toString()}` : ''

    const result = await request<Attendance[] | AttendanceResult>(`/api/MyAttendance/attendance${qs}`)
    let items: Attendance[] = []
    if (Array.isArray(result)) {
      items = result
    } else if (result && Array.isArray((result as AttendanceResult).items)) {
      items = (result as AttendanceResult).items
    }
    if (items.length > 0) {
      extractDepartmentsFromAttendance(items)
    }
    return items
  },

  processAttendance: async (date?: string): Promise<void> => {
    return request<void>('/api/Attendance/process', {
      method: 'POST',
      body: JSON.stringify({ date: date || today() }),
    })
  },
}
