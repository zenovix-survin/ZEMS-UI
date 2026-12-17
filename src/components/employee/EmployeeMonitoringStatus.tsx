import { useEffect, useState } from 'react'

import {
  employeeLiveScreenService
} from '../../services/screenStreaming/employeeLiveScreenService'

import type {
  EmployeeLiveScreenStatus
} from '../../services/screenStreaming/employeeLiveScreenService'

import './EmployeeMonitoringStatus.css'

export function EmployeeMonitoringStatus() {
  const [status, setStatus] =
    useState<EmployeeLiveScreenStatus | null>(null)

  const [error, setError] = useState('')
  const [stopping, setStopping] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    let timer: number | undefined

    const loadStatus = async () => {
      try {
        const result =
          await employeeLiveScreenService.getStatus(
            controller.signal
          )

        if (!controller.signal.aborted) {
          setStatus(result)
          setError('')
        }
      } catch {
        if (!controller.signal.aborted) {
          setError('Monitoring status temporarily unavailable.')
        }
      } finally {
        if (!controller.signal.aborted) {
          timer = window.setTimeout(loadStatus, 3000)
        }
      }
    }

    void loadStatus()

    return () => {
      controller.abort()

      if (timer !== undefined) {
        window.clearTimeout(timer)
      }
    }
  }, [])

  const endRequest = async () => {
    if (!status?.sessionId || stopping) return

    setStopping(true)

    try {
      await employeeLiveScreenService.stopRequest(
        status.sessionId
      )

      setStatus(
        await employeeLiveScreenService.getStatus()
      )

      setError('')
    } catch {
      setError('Unable to end the request. Please retry.')
    } finally {
      setStopping(false)
    }
  }

  const requested = status?.status === 'Requested'

  const label = error
    ? 'Status unavailable'
    : requested
      ? 'Viewing requested'
      : status?.status === 'Idle'
        ? 'Connected · Not streaming'
        : status
          ? 'Unavailable'
          : 'Checking connection...'

  return (
    <section
      className="employee-monitoring-status"
      aria-label="Workplace monitoring status"
    >
      <div className="monitoring-status-content">
        <h3>Workplace monitoring</h3>

        <p>
          {status?.machineName ??
            'No connected computer identified'}
        </p>

        <p>
          {requested
            ? 'An administrator has requested screen viewing. No video is being transmitted.'
            : 'Screen sharing status is displayed here.'}
        </p>

        {error && (
          <p role="alert" className="monitoring-error">
            {error}
          </p>
        )}
      </div>

      <div className="monitoring-status-actions">
        <span
          className={`monitoring-status-badge ${
            requested ? 'requested' : ''
          }`}
          role="status"
        >
          {label}
        </span>

        {requested && (
          <button
            type="button"
            className="monitoring-stop-btn"
            disabled={stopping}
            onClick={() => void endRequest()}
          >
            {stopping
              ? 'Ending...'
              : 'End viewing request'}
          </button>
        )}
      </div>
    </section>
  )
}