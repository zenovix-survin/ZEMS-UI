import { request } from '../httpClient'

export interface EmployeeLiveScreenStatus {
  employeeId: number
  machineName: string | null
  deviceConnected: boolean
  clientAgentOnline: boolean
  status: 'Idle' | 'Requested' | 'Unavailable'
  sessionId: string | null
}

export const employeeLiveScreenService = {
  getStatus: (
    signal?: AbortSignal
  ): Promise<EmployeeLiveScreenStatus> =>
    request<EmployeeLiveScreenStatus>(
      '/api/employee/live-screen/status',
      { signal }
    ),

  stopRequest: (sessionId: string): Promise<void> =>
    request<void>(
      `/api/employee/live-screen/sessions/${sessionId}/stop`,
      { method: 'POST' }
    )
}