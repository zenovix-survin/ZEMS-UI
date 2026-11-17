import type {
  ApplyLeaveDto,
  LeaveResponseDto,
  LeaveBalanceResDto,
  LeaveStatus,
} from '../types/index.ts'
import { request } from './httpClient.ts'
import { today } from '../utils/formatters.ts'
import {
  getLeavesFromStore,
  saveLeaveToStore,
  updateLeaveInStore,
} from './storage/leavesStore.ts'

export function normalizeLeaveResponse(raw: unknown): LeaveResponseDto {
  const r = (raw as Record<string, unknown>) || {}
  const fromDate = String(r.fromDate || r.FromDate || r.startDate || r.StartDate || today())
  const toDate = String(r.toDate || r.ToDate || r.endDate || r.EndDate || fromDate)
  return {
    id: Number(r.id || r.Id || r.leaveId || r.LeaveId || Date.now()),
    employeeId: Number(r.employeeId || r.EmployeeId || 0),
    employeeCode: String(r.employeeCode || r.EmployeeCode || ''),
    employeeName: String(r.employeeName || r.EmployeeName || ''),
    department: (r.department as string) || (r.Department as string) || null,
    leaveType: String(r.leaveType || r.LeaveType || 'Casual Leave'),
    fromDate,
    toDate,
    startDate: fromDate,
    endDate: toDate,
    daysCount: Number(r.daysCount || r.DaysCount || 1),
    isHalfDay: Boolean(r.isHalfDay || r.IsHalfDay),
    reason: String(r.reason || r.Reason || ''),
    appliedOn: String(r.appliedOn || r.AppliedOn || today()),
    status: String(r.status || r.Status || 'Pending') as LeaveStatus,
    remark: (r.remark as string) || (r.Remark as string) || null,
    approverRemarks:
      (r.approverRemarks as string) ||
      (r.ApproverRemarks as string) ||
      (r.remark as string) ||
      (r.Remark as string) ||
      (r.remarks as string) ||
      (r.Remarks as string) ||
      null,
    rejectionReason:
      (r.rejectionReason as string) ||
      (r.RejectionReason as string) ||
      (r.reason as string) ||
      null,
    reviewerEmployeeId:
      (r.reviewerEmployeeId as number) || (r.ReviewerEmployeeId as number) || null,
    reviewerName: (r.reviewerName as string) || (r.ReviewerName as string) || null,
    reviewedOn: (r.reviewedOn as string) || (r.ReviewedOn as string) || null,
    notifyEmployeeId:
      (r.notifyEmployeeId as number) || (r.NotifyEmployeeId as number) || null,
    notifyEmployeeName:
      (r.notifyEmployeeName as string) || (r.NotifyEmployeeName as string) || null,
  }
}

export const leaveService = {
  applyLeave: async (employeeId: number, dto: ApplyLeaveDto): Promise<LeaveResponseDto> => {
    const numEmpId = Number(employeeId)
    const payload = {
      employeeId: numEmpId,
      EmployeeId: numEmpId,
      leaveType: dto.leaveType,
      LeaveType: dto.leaveType,
      fromDate: dto.fromDate,
      FromDate: dto.fromDate,
      toDate: dto.toDate,
      ToDate: dto.toDate,
      startDate: dto.fromDate,
      StartDate: dto.fromDate,
      endDate: dto.toDate,
      EndDate: dto.toDate,
      daysCount: dto.daysCount ?? 1,
      DaysCount: dto.daysCount ?? 1,
      isHalfDay: Boolean(dto.isHalfDay),
      IsHalfDay: Boolean(dto.isHalfDay),
      reason: dto.reason,
      Reason: dto.reason,
      notifyEmployeeId: dto.notifyEmployeeId ?? null,
      NotifyEmployeeId: dto.notifyEmployeeId ?? null,
      notifyEmployeeName: dto.notifyEmployeeName ?? null,
      NotifyEmployeeName: dto.notifyEmployeeName ?? null,
    }

    let createdLeave: LeaveResponseDto | null = null
    const endpoints = [
      '/api/Leave',
      
    ]

    for (const ep of endpoints) {
      try {
        const res = await request<LeaveResponseDto>(ep, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        if (res && (res.id || (res as unknown as { leaveId?: number }).leaveId)) {
          createdLeave = normalizeLeaveResponse(res)
          break
        }
      } catch {
        // try next endpoint or fallback
      }
    }

  if (!createdLeave) {
  throw new Error('Unable to apply leave. Please check the API response.');
}

    saveLeaveToStore(createdLeave)
    return createdLeave
  },


getMyLeave: async (employeeId: number): Promise<LeaveResponseDto[]> => {
  const res = await request<LeaveResponseDto[]>('/api/Leave/my');

  if (!Array.isArray(res)) {
    throw new Error('Invalid response from leave API.');
  }

  return res.map(normalizeLeaveResponse);
},


  getMyLeaveBalance: async (
    employeeId: number,
    year?: number | null,
  ): Promise<LeaveBalanceResDto[]> => {
    const numEmpId = Number(employeeId)
    const currentYear = year || new Date().getFullYear()
    const endpoints = [
      `/api/Leave/my/balance?employeeId=${numEmpId}&year=${currentYear}`,
      `/api/Leave/balances/${numEmpId}?year=${currentYear}`,
      `/api/Leave/balance/${numEmpId}`,
      `/api/Leaves/balance?employeeId=${numEmpId}&year=${currentYear}`,
    ]

    for (const ep of endpoints) {
      try {
        const res = await request<LeaveBalanceResDto[] | { items?: LeaveBalanceResDto[] }>(ep)
        if (Array.isArray(res) && res.length > 0) {
          return res.map((b) => ({
            leaveType: b.leaveType || (b as unknown as { type?: string }).type || 'Leave',
            totalAllowed: Number(b.totalAllowed ?? 0),
            used: Number(b.used ?? 0),
            available: Number(b.available ?? 0),
            year: currentYear,
          }))
        }
        const obj = res as { items?: LeaveBalanceResDto[] } | null
        if (obj && Array.isArray(obj.items) && obj.items.length > 0) {
          return obj.items.map((b: LeaveBalanceResDto) => ({
            leaveType: b.leaveType,
            totalAllowed: Number(b.totalAllowed ?? 0),
            used: Number(b.used ?? 0),
            available: Number(b.available ?? 0),
            year: currentYear,
          }))
        }
      } catch {
        // try next
      }
    }

    const allLeaves = getLeavesFromStore().filter(
      (l) => Number(l.employeeId) === numEmpId && l.status !== 'Cancelled' && l.status !== 'Rejected',
    )
    const calcUsed = (type: string) =>
      allLeaves
        .filter((l) => l.leaveType.toLowerCase().includes(type.toLowerCase()))
        .reduce((sum, l) => sum + (l.daysCount || 1), 0)

    const usedCL = calcUsed('paid')
    const usedSL = calcUsed('Sick')

    return [
      { leaveType: 'Casual Leave', totalAllowed: 12, used: usedCL, available: Math.max(0, 12 - usedCL), year: currentYear },
      { leaveType: 'Sick Leave', totalAllowed: 10, used: usedSL, available: Math.max(0, 10 - usedSL), year: currentYear }
    ]
  },

  cancelLeave: async (leaveId: number): Promise<boolean> => {
    const numLeaveId = Number(leaveId)
    const endpoints = [
      { url: `/api/Leave/${numLeaveId}/cancel`, method: 'PUT' }
    ]

    for (const ep of endpoints) {
      try {
        await request<unknown>(ep.url, { method: ep.method })
        updateLeaveInStore(numLeaveId, { status: 'Cancelled' })
        return true
      } catch {
        // try next
      }
    }

    updateLeaveInStore(numLeaveId, { status: 'Cancelled' })
    return true
  },


getAllRequests: async (
  status?: LeaveStatus | null,
  employeeId?: number | null,
): Promise<LeaveResponseDto[]> => {
  const params = new URLSearchParams();

  if (status) params.set('status', status);
  if (employeeId) params.set('employeeId', String(employeeId));

  const qs = params.toString() ? `?${params.toString()}` : '';

  const res = await request<LeaveResponseDto[]>(
    `/api/Leave/requests${qs}`
  );

  if (!Array.isArray(res)) {
    throw new Error('Invalid response from leave API.');
  }

  return res.map(normalizeLeaveResponse);
},


  approveLeave: async (
    leaveId: number,
    reviewerEmployeeId: number,
    remarks?: string,
  ): Promise<boolean> => {
    const numLeaveId = Number(leaveId)
    const note = remarks?.trim() || 'Approved by administrator'

    try {
      await request<unknown>(`/api/Leave/${numLeaveId}/approve`, {
        method: 'PUT',
        body: JSON.stringify({ remark: note }),
      })
    } catch {
      // ignore
    }

    updateLeaveInStore(numLeaveId, {
      status: 'Approved',
      approverRemarks: note,
      reviewerEmployeeId,
      reviewedOn: today(),
    })

    return true
  },

  rejectLeave: async (
    leaveId: number,
    reviewerEmployeeId: number,
    reason?: string | null,
  ): Promise<boolean> => {
    const numLeaveId = Number(leaveId)
    const note = reason?.trim() || 'Rejected by administrator'

    try {
      await request<unknown>(`/api/Leave/${numLeaveId}/reject`, {
        method: 'PUT',
        body: JSON.stringify({ remark: note }),
      })
    } catch {
      // ignore
    }

    updateLeaveInStore(numLeaveId, {
      status: 'Rejected',
      approverRemarks: note,
      rejectionReason: note,
      reviewerEmployeeId,
      reviewedOn: today(),
    })

    return true
  },
}
