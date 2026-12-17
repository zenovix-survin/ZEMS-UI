import { useEffect, useState } from 'react'
import LiveScreenPlayer from '../components/admin/LiveScreenPlayer.tsx'
import {
  createLiveScreenConnection,
  connectLiveScreen,
} from '../services/screenStreaming/liveScreenConnection.ts'

import type {
  LiveScreenEmployee
} from '../types/liveScreen.ts'
import { liveScreenService } from '../services/screenStreaming/liveScreenService.ts'

export function LiveMonitoringPage() {

  const [employees, setEmployees] =
    useState<LiveScreenEmployee[]>([])

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')
  const [showTestPlayer, setShowTestPlayer] = useState(false)
  const [hubStatus, setHubStatus] = useState('Connecting')

useEffect(() => {

    const controller = new AbortController()

    const connection = createLiveScreenConnection()

    let disposed = false
    let loadingEmployees = false

    connection.onreconnecting(() => {
      if (!disposed) setHubStatus('Reconnecting')
    })

    connection.onreconnected(() => {
      if (!disposed) setHubStatus('Connected')
    })

    connection.onclose(() => {
      if (!disposed) setHubStatus('Disconnected')
    })

    async function initializeConnection() {

      try {

        const response =
          await connectLiveScreen(connection)

        if (!disposed) {
          setHubStatus(response.status)
        }

      } catch {

        if (!disposed) {
          setHubStatus('Connection failed')
        }
      }
    }

    async function loadEmployees() {

      if (loadingEmployees || disposed) return

      loadingEmployees = true

      try {

        const response =
          await liveScreenService.getEmployees(
            controller.signal
          )

        if (!disposed) {
          setEmployees(response)
          setError('')
        }

      } catch (err) {

        if (!disposed) {

          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load employees'
          )
        }

      } finally {

        loadingEmployees = false

        if (!disposed) setLoading(false)
      }
    }

    void initializeConnection()
    void loadEmployees()

    const timer = window.setInterval(
      loadEmployees,
      10000
    )

    return () => {

      disposed = true

      controller.abort()

      window.clearInterval(timer)

      void connection.stop().catch(() => {})
    }

  }, [])

  return (

    <section className="live-monitoring-page">

      <h2>Live Employee Monitoring</h2>
{import.meta.env.DEV && (

  <button onClick={() => setShowTestPlayer(true)}>
    Test WebRTC Player
  </button>

)}
      <p>
        SignalR connection: {hubStatus}
      </p>

      <p>
        Total devices: {employees.length}
      </p>

      <p>
        Connected devices: {
          employees.filter(x =>
            x.isDeviceConnected
          ).length
        }
      </p>

      {loading && <p>Loading employees...</p>}

      {error && <p role="alert">{error}</p>}

      <table className="live-monitoring-table">

        <thead>
          <tr>
            <th>Employee</th>
            <th>Computer</th>
            <th>Device status</th>
            <th>ClientAgent</th>
            <th>Live view</th>
          </tr>
        </thead>

        <tbody>

          {employees.map(employee => (

            <tr key={employee.deviceId}>

              <td>{employee.employeeName}</td>

              <td>{employee.machineName}</td>

              <td>
                {
                  employee.isDeviceOnline &&
                  employee.isDeviceConnected
                    ? 'Online'
                    : 'Offline'
                }
              </td>

              <td>
                {
                  employee.isClientAgentOnline
                    ? 'Running'
                    : 'Unavailable'
                }
              </td>

              <td>
                {
                  employee.isLiveViewAvailable
                    ? 'Sharing available'
                    : 'Not available'
                }
              </td>

            </tr>

          ))}

        </tbody>
        {import.meta.env.DEV && showTestPlayer && (

  <LiveScreenPlayer
    employeeName="Video transport test"
    whepUrl="http://127.0.0.1:18889/transport-test/whep"
    username="testviewer"
    password="ZemsLocalViewTest"
    onClose={() => setShowTestPlayer(false)}
  />

)}

      </table>

    </section>

    
  )
}
