import { request } from '../httpClient'

export interface EmployeeLiveScreenStatus {
  employeeId: number
  machineName: string | null
  deviceConnected: boolean
  clientAgentOnline: boolean
  status: 'Idle' | 'Requested' | 'Connecting' | 'Active' | 'Unavailable'
  sharingAuthorized?: boolean
  policyVersion?: number
  ready?: boolean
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

  authorize: (accepted: boolean, policyVersion: number): Promise<void> =>
    request<void>('/api/employee/live-screen/authorization', {
      method: 'POST',
      body: JSON.stringify({ accepted, policyVersion })
    }),

  stopRequest: (sessionId: string): Promise<void> =>
    request<void>(
      `/api/employee/live-screen/sessions/${sessionId}/stop`,
      { method: 'POST' }
    )
}