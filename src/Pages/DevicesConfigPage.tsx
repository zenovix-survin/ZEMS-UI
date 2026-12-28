import { useCallback, useEffect, useState } from 'react'
import type { Employee } from '../types/index.ts'
import type {
  ComputerDevice,
  EnrollComputerResponse,
  MonitoringConfig,
} from '../types/monitoring.ts'
import {
  formatIstDateTime,
  monitoringService,
} from '../services/monitoringService.ts'
import './MonitoringPages.css'

interface DevicesConfigPageProps {
  employees: Employee[]
}

const DEFAULT_CONFIG: MonitoringConfig = {
  id: 0,
  computerDeviceId: null,
  screenshotIntervalSeconds: 300,
  screenshotJpegQuality: 60,
  activityPollIntervalSeconds: 3,
  minIntervalDurationSeconds: 5,
  idleThresholdSeconds: 60,
  activityUploadIntervalSeconds: 60,
  activityUploadBatchSize: 100,
  showTrayIcon: false,
  showStartupNotification: false,
}

export function DevicesConfigPage({ employees }: DevicesConfigPageProps) {
  const [devices, setDevices] = useState<ComputerDevice[]>([])
  const [loadingDevices, setLoadingDevices] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Enrollment form
  const [enrollEmpId, setEnrollEmpId] = useState<string>(
    employees[0] ? String(employees[0].id) : '',
  )
  const [enrollWindowsUser, setEnrollWindowsUser] = useState('')
  const [enrolling, setEnrolling] = useState(false)
  const [enrollmentResult, setEnrollmentResult] =
    useState<EnrollComputerResponse | null>(null)

  // Reassign modal state
  const [reassignTarget, setReassignTarget] = useState<ComputerDevice | null>(null)
  const [reassignEmpId, setReassignEmpId] = useState('')
  const [reassignWindowsUser, setReassignWindowsUser] = useState('')
  const [reassigning, setReassigning] = useState(false)

  // Monitoring config state
  const [configScope, setConfigScope] = useState<string>('global')
  const [config, setConfig] = useState<MonitoringConfig>(DEFAULT_CONFIG)
  const [loadingConfig, setLoadingConfig] = useState(false)
  const [savingConfig, setSavingConfig] = useState(false)

  useEffect(() => {
    if (!enrollEmpId && employees.length > 0) {
      setEnrollEmpId(String(employees[0].id))
    }
  }, [employees, enrollEmpId])

  const loadDevices = useCallback(async () => {
    setLoadingDevices(true)
    setError('')
    try {
      const list = await monitoringService.getDevices()
      setDevices(list)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load devices.')
    } finally {
      setLoadingDevices(false)
    }
  }, [])

  const loadConfig = useCallback(async (scope: string) => {
    setLoadingConfig(true)
    setError('')
    try {
      const deviceId = scope === 'global' ? null : Number(scope)
      const data = await monitoringService.getMonitoringConfig(deviceId)
      setConfig({
        ...DEFAULT_CONFIG,
        ...data,
        computerDeviceId: deviceId,
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load monitoring config.')
    } finally {
      setLoadingConfig(false)
    }
  }, [])

  useEffect(() => {
    void loadDevices()
  }, [loadDevices])

  useEffect(() => {
    void loadConfig(configScope)
  }, [configScope, loadConfig])

  const handleEnroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!enrollEmpId || !enrollWindowsUser.trim()) {
      setError('Select an employee and enter the Windows username.')
      return
    }
    setEnrolling(true)
    setError('')
    setSuccess('')
    setEnrollmentResult(null)
    try {
      const result = await monitoringService.enrollDevice({
        employeeId: Number(enrollEmpId),
        windowsUserName: enrollWindowsUser.trim(),
      })
      setEnrollmentResult(result)
      setEnrollWindowsUser('')
      setSuccess('One-time enrollment token generated. Copy it now before leaving this page.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enrollment failed.')
    } finally {
      setEnrolling(false)
    }
  }

  const openReassign = (device: ComputerDevice) => {
    setReassignTarget(device)
    setReassignEmpId(
      device.assignedEmployeeId
        ? String(device.assignedEmployeeId)
        : employees[0]
          ? String(employees[0].id)
          : '',
    )
    setReassignWindowsUser(device.windowsUserName ?? '')
    setError('')
    setSuccess('')
  }

  const handleReassign = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reassignTarget || !reassignEmpId || !reassignWindowsUser.trim()) return
    setReassigning(true)
    setError('')
    setSuccess('')
    try {
      await monitoringService.reassignDevice(reassignTarget.id, {
        employeeId: Number(reassignEmpId),
        windowsUserName: reassignWindowsUser.trim(),
      })
      setSuccess(`Device "${reassignTarget.machineName}" reassigned successfully.`)
      setReassignTarget(null)
      await loadDevices()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reassign failed.')
    } finally {
      setReassigning(false)
    }
  }

  const handleDeactivate = async (device: ComputerDevice) => {
    if (
      !window.confirm(
        `Deactivate "${device.machineName}"? It will no longer be able to upload monitoring data.`,
      )
    ) {
      return
    }
    setError('')
    setSuccess('')
    try {
      await monitoringService.deactivateDevice(device.id)
      setSuccess(`Device "${device.machineName}" deactivated.`)
      if (configScope === String(device.id)) setConfigScope('global')
      await loadDevices()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deactivation failed.')
    }
  }

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingConfig(true)
    setError('')
    setSuccess('')
    try {
      const saved = await monitoringService.upsertMonitoringConfig({
        ...config,
        computerDeviceId: configScope === 'global' ? null : Number(configScope),
      })
      setConfig({
        ...DEFAULT_CONFIG,
        ...saved,
        computerDeviceId: configScope === 'global' ? null : Number(configScope),
      })
      setSuccess(
        configScope === 'global'
          ? 'Global monitoring configuration saved.'
          : 'Device-specific monitoring configuration saved.',
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save configuration.')
    } finally {
      setSavingConfig(false)
    }
  }

  const copyToken = async () => {
    if (!enrollmentResult) return
    try {
      await navigator.clipboard.writeText(enrollmentResult.enrollmentToken)
      setSuccess('Enrollment token copied to clipboard.')
    } catch {
      setError('Could not copy automatically. Please select and copy the token manually.')
    }
  }

  return (
    <div className="mon-page">
      {error && (
        <div className="mon-alert mon-alert-error">
          <span>{error}</span>
          <button type="button" className="mon-btn mon-btn-secondary mon-btn-sm" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}

      {success && (
        <div className="mon-alert mon-alert-success">
          <span>{success}</span>
          <button type="button" className="mon-btn mon-btn-secondary mon-btn-sm" onClick={() => setSuccess('')}>
            Dismiss
          </button>
        </div>
      )}

      {/* Enroll Device */}
      <div className="mon-card">
        <div className="mon-card-header">
          <div>
            <h3>Enroll New Employee Computer</h3>
            <p className="mon-subtitle">
              Generate a one-time enrollment token for the Windows AgentService installer (valid for 24 hours).
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleEnroll(e)}>
          <div className="mon-filters">
            <div className="mon-field" style={{ minWidth: 230 }}>
              <label htmlFor="enroll-emp">Employee</label>
              <select
                id="enroll-emp"
                value={enrollEmpId}
                onChange={(e) => setEnrollEmpId(e.target.value)}
              >
                {employees.length === 0 && <option value="">No employees</option>}
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeCode})
                  </option>
                ))}
              </select>
            </div>

            <div className="mon-field" style={{ minWidth: 220 }}>
              <label htmlFor="enroll-win">Windows Username</label>
              <input
                id="enroll-win"
                type="text"
                placeholder="e.g. john.doe or DESKTOP\john"
                value={enrollWindowsUser}
                onChange={(e) => setEnrollWindowsUser(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="mon-btn mon-btn-primary"
              disabled={enrolling || !enrollEmpId}
            >
              {enrolling ? 'Generating...' : 'Generate Token'}
            </button>
          </div>
        </form>

        {enrollmentResult && (
          <div style={{ marginTop: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div className="mon-subtitle">
              One-time token (expires {formatIstDateTime(enrollmentResult.expiresAtUtc)}):
            </div>
            <div className="mon-token-box">{enrollmentResult.enrollmentToken}</div>
            <div>
              <button type="button" className="mon-btn mon-btn-secondary mon-btn-sm" onClick={() => void copyToken()}>
                Copy Token
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Devices Table */}
      <div className="mon-card">
        <div className="mon-card-header">
          <div>
            <h3>Registered Devices ({devices.length})</h3>
            <p className="mon-subtitle">
              Online status is based on AgentService and ClientAgent heartbeats within the last 5 minutes.
            </p>
          </div>
          <button
            type="button"
            className="mon-btn mon-btn-secondary mon-btn-sm"
            disabled={loadingDevices}
            onClick={() => void loadDevices()}
          >
            {loadingDevices ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {loadingDevices && devices.length === 0 ? (
          <div className="mon-empty">Loading registered devices...</div>
        ) : devices.length === 0 ? (
          <div className="mon-empty">No registered devices found.</div>
        ) : (
          <div className="mon-table-wrap">
            <table className="mon-table">
              <thead>
                <tr>
                  <th>Machine</th>
                  <th>Employee</th>
                  <th>Windows User</th>
                  <th>Service Status</th>
                  <th>ClientAgent</th>
                  <th>Version</th>
                  <th>Last Heartbeat (IST)</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {devices.map((dev) => (
                  <tr key={dev.id}>
                    <td>
                      <strong>{dev.machineName}</strong>
                      <div className="mon-subtitle">{dev.macAddress}</div>
                    </td>
                    <td>{dev.assignedEmployeeName || 'Unassigned'}</td>
                    <td>{dev.windowsUserName || '—'}</td>
                    <td>
                      <span
                        className={`mon-badge ${dev.isOnline ? 'mon-badge-online' : 'mon-badge-offline'}`}
                      >
                        {dev.isOnline ? 'Online' : 'Offline'}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`mon-badge ${
                          dev.isClientAgentOnline ? 'mon-badge-online' : 'mon-badge-offline'
                        }`}
                      >
                        {dev.isClientAgentOnline ? 'Active' : 'Offline'}
                      </span>
                    </td>
                    <td>{dev.clientAgentVersion || '—'}</td>
                    <td>{formatIstDateTime(dev.lastHeartbeatUtc)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.45rem' }}>
                        <button
                          type="button"
                          className="mon-btn mon-btn-secondary mon-btn-sm"
                          onClick={() => openReassign(dev)}
                        >
                          Reassign
                        </button>
                        <button
                          type="button"
                          className="mon-btn mon-btn-danger mon-btn-sm"
                          onClick={() => void handleDeactivate(dev)}
                        >
                          Deactivate
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Monitoring Config */}
      <div className="mon-card">
        <div className="mon-card-header">
          <div>
            <h3>Monitoring Configuration</h3>
            <p className="mon-subtitle">
              Configure screenshot interval, image quality, idle threshold, and upload settings globally or per device.
            </p>
          </div>
          <div className="mon-field" style={{ minWidth: 230 }}>
            <label htmlFor="cfg-scope">Scope</label>
            <select
              id="cfg-scope"
              value={configScope}
              onChange={(e) => setConfigScope(e.target.value)}
            >
              <option value="global">Global Default (All Devices)</option>
              {devices.map((dev) => (
                <option key={dev.id} value={String(dev.id)}>
                  Device: {dev.machineName}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loadingConfig ? (
          <div className="mon-empty">Loading configuration...</div>
        ) : (
          <form onSubmit={(e) => void handleSaveConfig(e)}>
            <div className="mon-form-grid">
              <div className="mon-field">
                <label htmlFor="cfg-shot-int">Screenshot Interval (sec, 0=off)</label>
                <input
                  id="cfg-shot-int"
                  type="number"
                  min={0}
                  max={3600}
                  value={config.screenshotIntervalSeconds}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      screenshotIntervalSeconds: Number(e.target.value),
                    }))
                  }
                />
              </div>

              <div className="mon-field">
                <label htmlFor="cfg-shot-q">JPEG Quality (1–100)</label>
                <input
                  id="cfg-shot-q"
                  type="number"
                  min={1}
                  max={100}
                  value={config.screenshotJpegQuality}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      screenshotJpegQuality: Number(e.target.value),
                    }))
                  }
                />
              </div>

              <div className="mon-field">
                <label htmlFor="cfg-poll">Activity Poll Interval (sec)</label>
                <input
                  id="cfg-poll"
                  type="number"
                  min={1}
                  max={60}
                  value={config.activityPollIntervalSeconds}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      activityPollIntervalSeconds: Number(e.target.value),
                    }))
                  }
                />
              </div>

              <div className="mon-field">
                <label htmlFor="cfg-min">Min Activity Duration (sec)</label>
                <input
                  id="cfg-min"
                  type="number"
                  min={1}
                  max={300}
                  value={config.minIntervalDurationSeconds}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      minIntervalDurationSeconds: Number(e.target.value),
                    }))
                  }
                />
              </div>

              <div className="mon-field">
                <label htmlFor="cfg-idle">Idle Threshold (sec)</label>
                <input
                  id="cfg-idle"
                  type="number"
                  min={10}
                  max={3600}
                  value={config.idleThresholdSeconds}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      idleThresholdSeconds: Number(e.target.value),
                    }))
                  }
                />
              </div>

              <div className="mon-field">
                <label htmlFor="cfg-up-int">Activity Upload Interval (sec)</label>
                <input
                  id="cfg-up-int"
                  type="number"
                  min={10}
                  max={3600}
                  value={config.activityUploadIntervalSeconds}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      activityUploadIntervalSeconds: Number(e.target.value),
                    }))
                  }
                />
              </div>

              <div className="mon-field">
                <label htmlFor="cfg-batch">Upload Batch Size (1–500)</label>
                <input
                  id="cfg-batch"
                  type="number"
                  min={1}
                  max={500}
                  value={config.activityUploadBatchSize}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      activityUploadBatchSize: Number(e.target.value),
                    }))
                  }
                />
              </div>

              {/* <div className="mon-checkbox-row">
                <input
                  id="cfg-tray"
                  type="checkbox"
                  checked={config.showTrayIcon}
                  onChange={(e) =>
                    setConfig((p) => ({ ...p, showTrayIcon: e.target.checked }))
                  }
                />
                <label htmlFor="cfg-tray">Show Tray Icon</label>
              </div>

              <div className="mon-checkbox-row">
                <input
                  id="cfg-notify"
                  type="checkbox"
                  checked={config.showStartupNotification}
                  onChange={(e) =>
                    setConfig((p) => ({
                      ...p,
                      showStartupNotification: e.target.checked,
                    }))
                  }
                />
                <label htmlFor="cfg-notify">Show Startup Notification</label>
              </div> */}
            </div>

            <div style={{ marginTop: '1.15rem' }}>
              <button type="submit" className="mon-btn mon-btn-primary" disabled={savingConfig}>
                {savingConfig ? 'Saving...' : 'Save Configuration'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Reassign Modal */}
      {reassignTarget && (
        <div
          className="mon-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setReassignTarget(null)}
        >
          <div className="mon-modal" style={{ minWidth: 360 }} onClick={(e) => e.stopPropagation()}>
            <div className="mon-modal-header">
              <strong>Reassign {reassignTarget.machineName}</strong>
              <button
                type="button"
                className="mon-btn mon-btn-secondary mon-btn-sm"
                onClick={() => setReassignTarget(null)}
              >
                Close
              </button>
            </div>
            <form onSubmit={(e) => void handleReassign(e)} style={{ padding: '1rem 1.25rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                <div className="mon-field">
                  <label htmlFor="reassign-emp">New Employee</label>
                  <select
                    id="reassign-emp"
                    value={reassignEmpId}
                    onChange={(e) => setReassignEmpId(e.target.value)}
                    required
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.fullName} ({emp.employeeCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mon-field">
                  <label htmlFor="reassign-win">Windows Username</label>
                  <input
                    id="reassign-win"
                    type="text"
                    value={reassignWindowsUser}
                    onChange={(e) => setReassignWindowsUser(e.target.value)}
                    required
                  />
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="mon-btn mon-btn-secondary"
                    onClick={() => setReassignTarget(null)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="mon-btn mon-btn-primary" disabled={reassigning}>
                    {reassigning ? 'Saving...' : 'Confirm Reassign'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
