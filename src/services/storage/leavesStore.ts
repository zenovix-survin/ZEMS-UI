import type { LeaveResponseDto } from '../../types/index.ts'

const LEAVES_STORAGE_KEY = 'zenovix_global_leave_requests'
const INITIAL_DEMO_LEAVES: LeaveResponseDto[] = []

export function getLeavesFromStore(): LeaveResponseDto[] {
  try {
    const raw = localStorage.getItem(LEAVES_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as LeaveResponseDto[]
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
    localStorage.setItem(LEAVES_STORAGE_KEY, JSON.stringify(INITIAL_DEMO_LEAVES))
    return INITIAL_DEMO_LEAVES
  } catch {
    return INITIAL_DEMO_LEAVES
  }
}

export function saveLeaveToStore(leave: LeaveResponseDto): void {
  try {
    const current = getLeavesFromStore()
    const index = current.findIndex((l) => Number(l.id) === Number(leave.id))
    let updated: LeaveResponseDto[]
    if (index >= 0) {
      updated = [...current]
      updated[index] = { ...updated[index], ...leave }
    } else {
      updated = [leave, ...current]
    }
    localStorage.setItem(LEAVES_STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // ignore
  }
}

export function updateLeaveInStore(leaveId: number, patch: Partial<LeaveResponseDto>): void {
  try {
    const current = getLeavesFromStore()
    const updated = current.map((l) => (Number(l.id) === Number(leaveId) ? { ...l, ...patch } : l))
    localStorage.setItem(LEAVES_STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // ignore
  }
}
