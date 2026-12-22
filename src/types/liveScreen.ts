export interface LiveScreenMonitor {
  monitorIndex: number
  name: string
  width: number
  height: number
  isPrimary: boolean
}

export interface LiveScreenEmployee {
  employeeId: number
  employeeName: string
  deviceId: number
  machineName: string
  isDeviceOnline: boolean
  isDeviceConnected: boolean
  isClientAgentOnline: boolean
  sharingAuthorized?: boolean
  isLiveViewAvailable: boolean
  isLocked?: boolean
  monitors?: LiveScreenMonitor[]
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