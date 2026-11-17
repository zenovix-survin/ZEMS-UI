import type { AttendanceCorrectionRequest } from '../types/index.ts'
import { request } from './httpClient.ts'

export const correctionService = {
  /**
   * Employee: Raise a punch correction request for a specific date
   * POST /api/MyAttendance/correction-request/{date}?testEmployeeId={employeeId}
   */
  raiseCorrectionRequest: async (
    date: string,
    reason: string,
    employeeId?: number,
  ): Promise<AttendanceCorrectionRequest> => {
    const formattedDate = (date || '').split('T')[0]
    const qs = employeeId ? `?testEmployeeId=${employeeId}` : ''
    return request<AttendanceCorrectionRequest>(
      `/api/MyAttendance/correction-request/${formattedDate}${qs}`,
      {
        method: 'POST',
        body: JSON.stringify({ reason: reason.trim() }),
      },
    )
  },

  /**
   * Employee: Fetch my correction requests
   * GET /api/MyAttendance/correction-requests?testEmployeeId={employeeId}
   */
  getMyCorrectionRequests: async (employeeId?: number): Promise<AttendanceCorrectionRequest[]> => {
    const qs = employeeId ? `?testEmployeeId=${employeeId}` : ''
    const res = await request<AttendanceCorrectionRequest[]>(
      `/api/MyAttendance/correction-requests${qs}`,
    )
    return Array.isArray(res) ? res : []
  },

  /**
   * Admin: Get all attendance correction requests
   * GET /api/AttendanceCorrection?status={status}&employeeId={employeeId}
   */
  getAttendanceCorrections: async (
    status?: string,
    employeeId?: number,
  ): Promise<AttendanceCorrectionRequest[]> => {
    const params = new URLSearchParams()
    if (status && status !== 'All') {
      params.set('status', status)
    }
    if (employeeId) {
      params.set('employeeId', String(employeeId))
    }
    const qs = params.toString() ? `?${params.toString()}` : ''
    const res = await request<AttendanceCorrectionRequest[]>(`/api/AttendanceCorrection${qs}`)
    return Array.isArray(res) ? res : []
  },

  /**
   * Admin: Approve a correction request
   * PUT /api/AttendanceCorrection/{id}/approve
   */
  approveAttendanceCorrection: async (
    id: number,
    adminRemark?: string,
  ): Promise<{ message: string }> => {
    return request<{ message: string }>(`/api/AttendanceCorrection/${id}/approve`, {
      method: 'PUT',
      body: JSON.stringify({ adminRemark: adminRemark?.trim() || 'Approved by admin' }),
    })
  },

  /**
   * Admin: Reject a correction request
   * PUT /api/AttendanceCorrection/{id}/reject
   */
  rejectAttendanceCorrection: async (
    id: number,
    adminRemark?: string,
  ): Promise<{ message: string }> => {
    return request<{ message: string }>(`/api/AttendanceCorrection/${id}/reject`, {
      method: 'PUT',
      body: JSON.stringify({ adminRemark: adminRemark?.trim() || 'Rejected by admin' }),
    })
  },
}
