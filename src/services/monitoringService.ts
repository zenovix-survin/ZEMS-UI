import { API_BASE_URL, getToken, request } from './httpClient.ts'
import type {
  ComputerDevice,
  EmployeeActivityLogItem,
  EmployeeMonitoringDashboard,
  EmployeePerformanceSummary,
  EmployeeScreenshotItem,
  EmployeeTimeline,
  EmployeeUsageSummary,
  EnrollComputerRequest,
  EnrollComputerResponse,
  MonitoringConfig,
  ProductivityRule,
  ReassignDeviceRequest,
} from '../types/monitoring.ts'

export const monitoringService = {
  // ── Screenshots ──────────────────────────────────────────────────────────
  getEmployeeScreenshots: (
    employeeId: number,
    date: string,
  ): Promise<EmployeeScreenshotItem[]> =>
    request<EmployeeScreenshotItem[]>(
      `/api/monitoring/employees/${employeeId}/screenshots?date=${encodeURIComponent(date)}`,
    ),

  fetchScreenshotBlobUrl: async (screenshotId: number): Promise<string> => {
    const token = getToken()
    const headers: Record<string, string> = {}
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const response = await fetch(
      `${API_BASE_URL}/api/monitoring/screenshots/${screenshotId}/file`,
      { headers },
    )

    if (!response.ok) {
      throw new Error(`Failed to load screenshot #${screenshotId} (HTTP ${response.status})`)
    }

    const blob = await response.blob()
    return URL.createObjectURL(blob)
  },

  // ── Activities, Timeline & Usage ─────────────────────────────────────────
  getEmployeeActivities: (
    employeeId: number,
    date: string,
  ): Promise<EmployeeActivityLogItem[]> =>
    request<EmployeeActivityLogItem[]>(
      `/api/monitoring/employees/${employeeId}/activities?date=${encodeURIComponent(date)}`,
    ),

  getEmployeeTimeline: (
    employeeId: number,
    date: string,
  ): Promise<EmployeeTimeline> =>
    request<EmployeeTimeline>(
      `/api/monitoring/employees/${employeeId}/timeline?date=${encodeURIComponent(date)}`,
    ),

  getEmployeeUsageSummary: (
    employeeId: number,
    date: string,
  ): Promise<EmployeeUsageSummary> =>
    request<EmployeeUsageSummary>(
      `/api/monitoring/employees/${employeeId}/usage-summary?date=${encodeURIComponent(date)}`,
    ),

  // ── Productivity / Performance ───────────────────────────────────────────
  getEmployeeShiftPerformance: (
    employeeId: number,
    date: string,
  ): Promise<EmployeePerformanceSummary> =>
    request<EmployeePerformanceSummary>(
      `/api/performance/employees/${employeeId}/shift-performance?date=${encodeURIComponent(date)}`,
    ),

  getEmployeeDashboard: (
    employeeId: number,
    from: string,
    to: string,
  ): Promise<EmployeeMonitoringDashboard> =>
    request<EmployeeMonitoringDashboard>(
      `/api/performance/employees/${employeeId}/dashboard?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ),

  // ── Productivity Rules ───────────────────────────────────────────────────
  getProductivityRules: (): Promise<ProductivityRule[]> =>
    request<ProductivityRule[]>('/api/monitoring/productivity-rules'),

  createProductivityRule: (
    payload: Omit<ProductivityRule, 'id'>,
  ): Promise<ProductivityRule> =>
    request<ProductivityRule>('/api/monitoring/productivity-rules', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProductivityRule: (
    id: number,
    payload: Omit<ProductivityRule, 'id'>,
  ): Promise<ProductivityRule> =>
    request<ProductivityRule>(`/api/monitoring/productivity-rules/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteProductivityRule: (id: number): Promise<{ message: string }> =>
    request<{ message: string }>(`/api/monitoring/productivity-rules/${id}`, {
      method: 'DELETE',
    }),

  // ── Devices ──────────────────────────────────────────────────────────────
  getDevices: (): Promise<ComputerDevice[]> =>
    request<ComputerDevice[]>('/api/monitoring/devices'),

  enrollDevice: (
    payload: EnrollComputerRequest,
  ): Promise<EnrollComputerResponse> =>
    request<EnrollComputerResponse>('/api/monitoring/devices/enroll', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reassignDevice: (
    deviceId: number,
    payload: ReassignDeviceRequest,
  ): Promise<{ message: string }> =>
    request<{ message: string }>(`/api/monitoring/devices/${deviceId}/reassign`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deactivateDevice: (deviceId: number): Promise<{ message: string }> =>
    request<{ message: string }>(`/api/monitoring/devices/${deviceId}`, {
      method: 'DELETE',
    }),

  // ── Monitoring Config ────────────────────────────────────────────────────
  getMonitoringConfig: (deviceId?: number | null): Promise<MonitoringConfig> => {
    const query =
      deviceId && deviceId > 0 ? `?deviceId=${encodeURIComponent(deviceId)}` : ''
    return request<MonitoringConfig>(`/api/monitoring/config${query}`)
  },

  upsertMonitoringConfig: (
    payload: Partial<MonitoringConfig>,
  ): Promise<MonitoringConfig> =>
    request<MonitoringConfig>('/api/monitoring/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
}

export function formatDurationSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds || 0))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60

  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m ${seconds}s`
  return `${seconds}s`
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function formatIstTime(utcIso: string): string {
  const dt = new Date(utcIso)
  if (Number.isNaN(dt.getTime())) return utcIso
  return dt.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  })
}

export function formatIstDateTime(utcIso?: string | null): string {
  if (!utcIso) return '—'
  const dt = new Date(utcIso)
  if (Number.isNaN(dt.getTime())) return utcIso
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  })
}

export function getHostLabel(url?: string | null): string {
  if (!url) return '—'
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}
