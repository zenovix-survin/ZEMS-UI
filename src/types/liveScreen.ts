export interface LiveScreenEmployee {
  employeeId: number
  employeeName: string
  deviceId: number
  machineName: string
  isDeviceOnline: boolean
  isDeviceConnected: boolean
  isClientAgentOnline: boolean
  isLiveViewAvailable: boolean
}

export interface LiveScreenSession {
  sessionId: string
  employeeId: number
  deviceId: number
  administratorId: string
  monitorIndex: number
  framesPerSecond: number
  status: number | string
  createdAtUtc: string
  expiresAtUtc: string
  endedAtUtc?: string | null
}

export interface LiveScreenPing {
  status: string
  serverTimeUtc: string
}