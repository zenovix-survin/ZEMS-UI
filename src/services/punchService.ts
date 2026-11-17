import type { Punch } from '../types/index.ts'
import { request } from './httpClient.ts'

export const punchService = {
  getMyPunchLogs: async (date?: string): Promise<Punch[]> => {
    const qs = date ? `?date=${encodeURIComponent(date)}` : ''
    const res = await request<Punch[] | { punches: Punch[] }>(`/api/MyAttendance/punch-logs${qs}`)
    if (Array.isArray(res)) return res
    if (res && Array.isArray((res as { punches: Punch[] }).punches)) {
      return (res as { punches: Punch[] }).punches
    }
    return []
  },

  getEmpPunchLogs: async (
    employeeId: number,
    date?: string,
  ): Promise<Punch[]> => {
    const numId = Number(employeeId)
    if (!numId || Number.isNaN(numId)) return []
    const qs = date ? `?date=${encodeURIComponent(date)}` : ''
    try {
      const res = await request<Punch[] | { punches: Punch[] }>(`/api/Punch/employee/${numId}${qs}`)
      if (Array.isArray(res)) return res
      if (res && Array.isArray((res as { punches: Punch[] }).punches)) {
        return (res as { punches: Punch[] }).punches
      }
      return []
    } catch {
      return []
    }
  },

  simulatePunch: async (data: { employeeId: number; punchType: string; punchTimeUtc?: string }): Promise<Punch> => {
    return request<Punch>('/api/Punch/simulate', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  },

  getPunches: async (employeeId: number): Promise<Punch[]> => {
    const numId = Number(employeeId)
    if (!numId || Number.isNaN(numId)) return []
    try {
      const res = await request<Punch[] | { punches: Punch[] }>(`/api/Punch/employee/${numId}`)
      if (Array.isArray(res)) return res
      if (res && Array.isArray((res as { punches: Punch[] }).punches)) {
        return (res as { punches: Punch[] }).punches
      }
      return []
    } catch {
      return []
    }
  },
}
