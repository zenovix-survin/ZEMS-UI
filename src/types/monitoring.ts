export interface EmployeeScreenshotItem {
  id: number
  employeeId?: number
  computerDeviceId?: number
  capturedAtUtc: string
  fileSizeBytes: number
}

export interface EmployeeActivityLogItem {
  id: number
  activityType: string
  applicationName?: string | null
  windowTitle?: string | null
  websiteUrl?: string | null
  startedAtUtc: string
  endedAtUtc?: string | null
  durationSeconds: number
  productivityCategory: string
}

export interface EmployeeTimelineEvent {
  occurredAtUtc: string
  eventType: string
  title: string
  description?: string | null
  durationSeconds?: number | null
  screenshotId?: number | null
  applicationName?: string | null
  websiteUrl?: string | null
}

export interface EmployeeTimeline {
  employeeId: number
  date: string
  events: EmployeeTimelineEvent[]
}

export interface TopUsageItem {
  name: string
  type: 'Application' | 'Website' | string
  durationSeconds: number
}

export interface EmployeeUsageSummary {
  employeeId: number
  date: string
  applications: TopUsageItem[]
  websites: TopUsageItem[]
}

export interface EmployeePerformanceSummary {
  employeeId: number
  date: string
  shiftStatus: string
  totalShiftSeconds: number
  productiveSeconds: number
  unproductiveSeconds: number
  neutralSeconds: number
  idleSeconds: number
  activeSeconds: number
  unclassifiedSeconds: number
  totalTrackedSeconds: number
  unobservedSeconds: number
  classificationCoveragePercentage: number
  productiveActivePercentage: number | null
  productivityScorePercentage: number
  topApplicationsAndWebsites: TopUsageItem[]
}

export interface EmployeeMonitoringDashboard {
  employeeId: number
  employeeName: string
  employeeCode: string
  department: string
  shiftName: string
  fromDate: string
  toDate: string
  dailyPerformance: EmployeePerformanceSummary[]
}

export type ProductivityRuleType = 'Application' | 'Website'
export type ProductivityClassification = 'Productive' | 'Unproductive' | 'Neutral'

export interface ProductivityRule {
  id: number
  ruleType: ProductivityRuleType | string
  matchValue: string
  classification: ProductivityClassification | string
  priority: number
}

export interface ComputerDevice {
  id: number
  machineName: string
  macAddress: string
  operatingSystem: string
  isActive: boolean
  registeredAtUtc: string
  lastHeartbeatUtc?: string | null
  lastClientHeartbeatUtc?: string | null
  clientAgentVersion?: string | null
  assignedEmployeeId?: number | null
  assignedEmployeeName?: string | null
  windowsUserName?: string | null
  isOnline: boolean
  isClientAgentOnline: boolean
}

export interface EnrollComputerRequest {
  employeeId: number
  windowsUserName: string
}

export interface EnrollComputerResponse {
  enrollmentId: number
  enrollmentToken: string
  expiresAtUtc: string
}

export interface ReassignDeviceRequest {
  employeeId: number
  windowsUserName: string
}

export interface MonitoringConfig {
  id: number
  computerDeviceId?: number | null
  screenshotIntervalSeconds: number
  screenshotJpegQuality: number
  activityPollIntervalSeconds: number
  minIntervalDurationSeconds: number
  idleThresholdSeconds: number
  activityUploadIntervalSeconds: number
  activityUploadBatchSize: number
  showTrayIcon: boolean
  showStartupNotification: boolean
}
