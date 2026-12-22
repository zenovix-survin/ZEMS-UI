import { request } from '../httpClient.ts'

import type {
  LiveScreenEmployee,
  LiveScreenSession,
} from '../../types/liveScreen.ts'

export const liveScreenService = {

  getViewer: (sessionId: string) =>
    request<{ token: string; url: string; expiresAtUtc: string }>(
      `/api/live-screen/sessions/${sessionId}/viewer`, { method: 'POST' }
    ),

  getEmployees: (
    signal?: AbortSignal
  ): Promise<LiveScreenEmployee[]> =>
    request<LiveScreenEmployee[]>(
      '/api/live-screen/employees',
      { signal }
    ),

  getEmployee: (
    employeeId: number
  ): Promise<LiveScreenEmployee> =>
    request<LiveScreenEmployee>(
      `/api/live-screen/employees/${employeeId}`
    ),

  getActiveSessions: (): Promise<LiveScreenSession[]> =>
    request<LiveScreenSession[]>(
      '/api/live-screen/sessions/active'
    ),

  getSession: (
    sessionId: string
  ): Promise<LiveScreenSession> =>
    request<LiveScreenSession>(
      `/api/live-screen/sessions/${sessionId}`
    ),

  stopSession: async (
    sessionId: string
  ): Promise<void> => {

    await request<void>(
      `/api/live-screen/sessions/${sessionId}/stop`,
      {
        method: 'POST'
      }
    )
  },

  setEmployeeAuthorization: (
    employeeId: number,
    enabled: boolean
  ): Promise<void> =>
    request<void>(
      `/api/live-screen/employees/${employeeId}/authorization`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ enabled })
      }
    ),

  startSession: (
  employeeId: number,
  monitorIndex: number = 0,
  framesPerSecond: number = 10
): Promise<LiveScreenSession> =>
  request<LiveScreenSession>(
    '/api/live-screen/sessions/start',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        employeeId,
        monitorIndex,
        framesPerSecond
      })
    }
  )
}