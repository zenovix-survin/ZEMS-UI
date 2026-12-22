import { useEffect, useRef, useState } from 'react'
import LiveScreenPlayer from '../components/admin/LiveScreenPlayer'
import { createLiveScreenConnection, connectLiveScreen } from '../services/screenStreaming/liveScreenConnection'
import { liveScreenService } from '../services/screenStreaming/liveScreenService'
import type { LiveScreenEmployee, LiveScreenSession } from '../types/liveScreen'

type Access = { sessionId: string; token: string; url: string; expiresAtUtc: string }
const active = (s: LiveScreenSession) => s.status === 2 || s.status === 'Active'

function getDefaultMonitorIndex(employee: LiveScreenEmployee): number {
  const monitors = employee.monitors ?? []
  if (monitors.length === 0) return 0
  return (monitors.find(m => m.isPrimary) ?? monitors[0]).monitorIndex
}

export function LiveMonitoringPage() {
  const [employees, setEmployees] = useState<LiveScreenEmployee[]>([])
  const [selectedMonitors, setSelectedMonitors] = useState<Record<number, number>>({})
  const [session, setSession] = useState<LiveScreenSession | null>(null)
  const [access, setAccess] = useState<Access | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [hubStatus, setHubStatus] = useState('Connecting')
  const current = useRef<LiveScreenSession | null>(null)
  const alive = useRef(false)

  useEffect(() => {
    alive.current = true
    const connection = createLiveScreenConnection()
    const controller = new AbortController()
    let timer: number | undefined
    let disposed = false
    connection.onreconnecting(() => { if (!disposed) setHubStatus('Reconnecting') })
    connection.onreconnected(() => { if (!disposed) setHubStatus('Connected') })
    connection.onclose(() => { if (!disposed) setHubStatus('Disconnected') })
    void connectLiveScreen(connection).then(r => {
      if (!disposed) setHubStatus(r.status)
    }).catch(() => { if (!disposed) setHubStatus('Disconnected') })

    const poll = async () => {
      try {
        const rows = await liveScreenService.getEmployees(controller.signal)
        if (!disposed) setEmployees(rows)
        const s = current.current
        if (s) {
          const sessions = await liveScreenService.getActiveSessions()
          if (disposed || current.current?.sessionId !== s.sessionId) return
          const latest = sessions.find(x => x.sessionId === s.sessionId)
          if (!latest) {
            current.current = null
            setSession(null); setAccess(null)
          } else {
            current.current = latest
            setSession(latest)
            if (!active(latest)) setAccess(null)
          }
        }
      } catch {
        if (!disposed) {
          setAccess(null)
          setError('Unable to verify viewing status. Video has been closed.')
        }
      } finally {
        if (!disposed) timer = window.setTimeout(poll, 2000)
      }
    }
    void poll()
    return () => {
      disposed = true; alive.current = false
      controller.abort(); window.clearTimeout(timer)
      const s = current.current
      current.current = null
      if (s) void liveScreenService.stopSession(s.sessionId).catch(() => {})
      void connection.stop().catch(() => {})
    }
  }, [])

  const activeId = session && active(session) ? session.sessionId : null
  useEffect(() => {
    if (!activeId) return
    let cancelled = false
    void liveScreenService.getViewer(activeId).then(grant => {
      if (!cancelled && current.current?.sessionId === activeId) setAccess({ ...grant, sessionId: activeId })
    }).catch(e => {
      if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to authorize player')
    })
    return () => { cancelled = true }
  }, [activeId])

  const start = async (employee: LiveScreenEmployee) => {
    const online = employee.isDeviceOnline && employee.isDeviceConnected && employee.isClientAgentOnline
    if (busy || current.current || !online || employee.isLocked) return
    const monitorIndex = selectedMonitors[employee.employeeId] ?? getDefaultMonitorIndex(employee)
    setBusy(true); setError('')
    try {
      const next = await liveScreenService.startSession(employee.employeeId, monitorIndex)
      if (!alive.current) {
        await liveScreenService.stopSession(next.sessionId)
        return
      }
      current.current = next
      setSession(next); setAccess(null)
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : 'Unable to start streaming')
    } finally { if (alive.current) setBusy(false) }
  }

  const toggleAuthorization = async (employee: LiveScreenEmployee, enabled: boolean) => {
    if (busy) return
    setBusy(true); setError('')
    try {
      await liveScreenService.setEmployeeAuthorization(employee.employeeId, enabled)
      const rows = await liveScreenService.getEmployees()
      if (alive.current) setEmployees(rows)
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : 'Unable to update policy access')
    } finally { if (alive.current) setBusy(false) }
  }

  const stop = async () => {
    const s = current.current
    if (!s || busy) return
    setAccess(null); setBusy(true)
    try {
      await liveScreenService.stopSession(s.sessionId)
      current.current = null
      setSession(null)
    } catch {
      setError('Unable to confirm server stop. Retry End viewing; the session will also expire.')
    } finally { setBusy(false) }
  }

  return (
    <section className="live-monitoring-page">
      <h2>Live Employee Monitoring</h2>
      <p>SignalR: {hubStatus} · Connected devices: {employees.filter(x => x.isDeviceConnected).length}</p>
      {error && <p role="alert">{error}</p>}
      <table className="live-monitoring-table">
        <thead>
          <tr>
            <th>Employee</th>
            <th>Computer</th>
            <th>Status</th>
            <th>Display</th>
            <th>Stream</th>
            <th>Access</th>
          </tr>
        </thead>
        <tbody>
          {employees.map(e => {
            const online = e.isDeviceOnline && e.isDeviceConnected && e.isClientAgentOnline
            const canStart = online && !e.isLocked && !busy && !session
            const monitors = e.monitors ?? []
            const selectedMonitor = selectedMonitors[e.employeeId] ?? getDefaultMonitorIndex(e)
            const statusText = !online
              ? 'Offline'
              : e.isLocked
                ? 'Locked'
                : session?.employeeId === e.employeeId
                  ? active(session) ? 'Live' : 'Connecting...'
                  : 'Ready'

            return (
              <tr key={e.deviceId}>
                <td>{e.employeeName}</td>
                <td>{e.machineName}</td>
                <td>{statusText}</td>
                <td>
                  {monitors.length > 0 ? (
                    <select
                      aria-label={`Select display for ${e.employeeName}`}
                      value={selectedMonitor}
                      disabled={busy || !!session}
                      onChange={ev =>
                        setSelectedMonitors(prev => ({
                          ...prev,
                          [e.employeeId]: Number(ev.target.value)
                        }))
                      }
                    >
                      {monitors.map(m => (
                        <option key={m.monitorIndex} value={m.monitorIndex}>
                          {`Display ${m.monitorIndex + 1} · ${m.width}×${m.height}${m.isPrimary ? ' (Primary)' : ''}`}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span>Primary (auto)</span>
                  )}
                </td>
                <td>
                  <button
                    type="button"
                    disabled={!canStart}
                    onClick={() => void start(e)}
                  >
                    {!online ? 'Offline' : e.isLocked ? 'Locked' : 'Start Streaming'}
                  </button>
                </td>
                <td>
                  {e.sharingAuthorized ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void toggleAuthorization(e, false)}
                    >
                      Revoke
                    </button>
                  ) : (
                    <span>Auto on start</span>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {session && <div>
        <h3>Current viewing session</h3>
        <p>{active(session) ? 'Live DXGI stream connected' : 'Connecting to display...'}</p>
        <button disabled={busy} onClick={() => void stop()}>Stop Streaming</button>
      </div>}
      {session && active(session) && access?.sessionId === session.sessionId &&
        <LiveScreenPlayer key={session.sessionId}
          employeeName={employees.find(e => e.employeeId === session.employeeId)?.employeeName ?? 'Employee'}
          whepUrl={access.url} accessToken={access.token} onClose={() => void stop()} />}
    </section>
  )
}
