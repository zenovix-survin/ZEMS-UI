import { useEffect, useState } from 'react'
import { employeeLiveScreenService } from '../../services/screenStreaming/employeeLiveScreenService'
import type { EmployeeLiveScreenStatus } from '../../services/screenStreaming/employeeLiveScreenService'
import './EmployeeMonitoringStatus.css'

export function EmployeeMonitoringStatus() {
  const [state, setState] = useState<EmployeeLiveScreenStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined
    const poll = async () => {
      try {
        const result = await employeeLiveScreenService.getStatus(controller.signal)
        if (!controller.signal.aborted) setState(result)
      } catch {
        if (!controller.signal.aborted) setState(null)
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(poll, 2000)
      }
    }
    void poll()
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [])

  const revoke = async () => {
    if (!state?.policyVersion || busy) return
    setBusy(true)
    setError('')
    try {
      await employeeLiveScreenService.authorize(false, state.policyVersion)
      setState(await employeeLiveScreenService.getStatus())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update authorization')
    } finally { setBusy(false) }
  }

  const active = state?.status === 'Active'
  const connecting = state?.status === 'Connecting' || state?.status === 'Requested'

  return (
    <section className="employee-monitoring-status" aria-label="Workplace screen monitoring">
      <div className="monitoring-status-content">
        <h3>Workplace screen monitoring</h3>
        <p>{state?.machineName ?? 'No verified device'}</p>
        <p role="status">
          {!state
            ? 'Status unavailable'
            : active
              ? 'Live viewing is active'
              : connecting
                ? 'Authorized live viewing is connecting'
                : state.ready
                  ? 'Idle · Ready under company policy'
                  : state.sharingAuthorized
                    ? 'Enabled · Waiting for active unlocked session'
                    : 'Disabled'}
        </p>
        <p>
          Authorized administrators may view your designated work display while your session is active and unlocked.
          Streaming automatically stops when you lock your screen, sign out, or revoke access. Audio is not captured.
        </p>
        {error && <p role="alert" className="monitoring-error">{error}</p>}
      </div>
      {state?.sharingAuthorized && (
        <div className="monitoring-status-actions">
          <button type="button" disabled={busy} onClick={() => void revoke()}>
            {busy ? 'Stopping…' : 'Stop and revoke'}
          </button>
        </div>
      )}
    </section>
  )
}
