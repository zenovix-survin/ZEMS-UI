import { useCallback, useEffect, useRef, useState } from 'react'
import type { Employee } from '../types/index.ts'
import type { EmployeeScreenshotItem } from '../types/monitoring.ts'
import {
  formatFileSize,
  formatIstDateTime,
  formatIstTime,
  monitoringService,
} from '../services/monitoringService.ts'
import { today } from '../services/api.ts'
import './MonitoringPages.css'

interface ScreenshotsPageProps {
  employees: Employee[]
}

export function ScreenshotsPage({ employees }: ScreenshotsPageProps) {
  const [employeeId, setEmployeeId] = useState<string>(
    employees[0] ? String(employees[0].id) : '',
  )
  const [date, setDate] = useState<string>(today())
  const [items, setItems] = useState<EmployeeScreenshotItem[]>([])
  const [blobUrls, setBlobUrls] = useState<Record<number, string>>({})
  const [failedIds, setFailedIds] = useState<Record<number, boolean>>({})
  const [selected, setSelected] = useState<EmployeeScreenshotItem | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const activeUrlsRef = useRef<string[]>([])

  const revokeAll = useCallback(() => {
    activeUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    activeUrlsRef.current = []
  }, [])

  useEffect(() => {
    if (!employeeId && employees.length > 0) {
      setEmployeeId(String(employees[0].id))
    }
  }, [employees, employeeId])

  useEffect(() => () => revokeAll(), [revokeAll])

  const loadScreenshots = useCallback(async () => {
    if (!employeeId || !date) return
    setLoading(true)
    setError('')
    setSelected(null)
    revokeAll()
    setBlobUrls({})
    setFailedIds({})

    try {
      const list = await monitoringService.getEmployeeScreenshots(
        Number(employeeId),
        date,
      )
      setItems(list)

      // Fetch authenticated image blobs in small parallel batches
      const batchSize = 6
      for (let i = 0; i < list.length; i += batchSize) {
        const batch = list.slice(i, i + batchSize)
        await Promise.all(
          batch.map(async (shot) => {
            try {
              const url = await monitoringService.fetchScreenshotBlobUrl(shot.id)
              activeUrlsRef.current.push(url)
              setBlobUrls((prev) => ({ ...prev, [shot.id]: url }))
            } catch {
              setFailedIds((prev) => ({ ...prev, [shot.id]: true }))
            }
          }),
        )
      }
    } catch (e) {
      setItems([])
      setError(e instanceof Error ? e.message : 'Unable to load screenshots.')
    } finally {
      setLoading(false)
    }
  }, [employeeId, date, revokeAll])

  useEffect(() => {
    if (employeeId && date) {
      void loadScreenshots()
    }
  }, [employeeId, date, loadScreenshots])

  const selectedIndex = selected
    ? items.findIndex((x) => x.id === selected.id)
    : -1

  return (
    <div className="mon-page">
      <div className="mon-card">
        <div className="mon-card-header">
          <div>
            <h3>Automatic Screenshots</h3>
            <p className="mon-subtitle">
              View captured work display snapshots by employee and date (IST timestamps).
            </p>
          </div>
          <span className="mon-badge mon-badge-screenshot">
            {items.length} screenshot{items.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="mon-filters">
          <div className="mon-field" style={{ minWidth: 230 }}>
            <label htmlFor="shot-emp">Employee</label>
            <select
              id="shot-emp"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
            >
              {employees.length === 0 && <option value="">No employees</option>}
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.fullName} ({emp.employeeCode})
                </option>
              ))}
            </select>
          </div>

          <div className="mon-field">
            <label htmlFor="shot-date">Date</label>
            <input
              id="shot-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="mon-btn mon-btn-primary"
            disabled={loading || !employeeId}
            onClick={() => void loadScreenshots()}
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="mon-alert mon-alert-error">
          <span>{error}</span>
          <button type="button" className="mon-btn mon-btn-secondary mon-btn-sm" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}

      <div className="mon-card">
        {loading && items.length === 0 ? (
          <div className="mon-empty">Loading screenshots...</div>
        ) : items.length === 0 ? (
          <div className="mon-empty">
            No screenshots found for the selected employee and date.
          </div>
        ) : (
          <div className="mon-screenshot-grid">
            {items.map((shot) => {
              const url = blobUrls[shot.id]
              const failed = failedIds[shot.id]
              return (
                <div
                  key={shot.id}
                  className="mon-shot-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelected(shot)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelected(shot)
                  }}
                >
                  {url ? (
                    <img
                      src={url}
                      alt={`Screenshot captured at ${formatIstTime(shot.capturedAtUtc)}`}
                      className="mon-shot-thumb"
                    />
                  ) : (
                    <div className="mon-shot-thumb">
                      {failed ? 'Image unavailable' : 'Loading preview...'}
                    </div>
                  )}
                  <div className="mon-shot-meta">
                    <strong>{formatIstTime(shot.capturedAtUtc)}</strong>
                    <span>{formatFileSize(shot.fileSizeBytes)}</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {selected && (
        <div
          className="mon-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelected(null)}
        >
          <div className="mon-modal" onClick={(e) => e.stopPropagation()}>
            <div className="mon-modal-header">
              <div>
                <strong>{formatIstDateTime(selected.capturedAtUtc)}</strong>
                <div className="mon-subtitle">
                  Screenshot #{selected.id} · {formatFileSize(selected.fileSizeBytes)}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className="mon-btn mon-btn-secondary mon-btn-sm"
                  disabled={selectedIndex <= 0}
                  onClick={() => setSelected(items[selectedIndex - 1])}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="mon-btn mon-btn-secondary mon-btn-sm"
                  disabled={selectedIndex < 0 || selectedIndex >= items.length - 1}
                  onClick={() => setSelected(items[selectedIndex + 1])}
                >
                  Next
                </button>
                <button
                  type="button"
                  className="mon-btn mon-btn-danger mon-btn-sm"
                  onClick={() => setSelected(null)}
                >
                  Close
                </button>
              </div>
            </div>
            <div className="mon-modal-body">
              {blobUrls[selected.id] ? (
                <img
                  src={blobUrls[selected.id]}
                  alt={`Screenshot ${selected.id}`}
                  className="mon-modal-img"
                />
              ) : (
                <div className="mon-empty">Preview unavailable.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
