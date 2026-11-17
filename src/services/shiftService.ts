import type { Shift } from '../types/index.ts'
import { request } from './httpClient.ts'

export const shiftService = {
  getShifts: async (): Promise<Shift[]> => {
    try {
      const res = await request<Shift[] | { shifts: Shift[] }>('/api/Shift')
      if (Array.isArray(res)) return res
      if (res && Array.isArray((res as { shifts: Shift[] }).shifts)) {
        return (res as { shifts: Shift[] }).shifts
      }
      return []
    } catch {
      return []
    }
  },
}
