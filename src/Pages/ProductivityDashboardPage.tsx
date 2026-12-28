import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Employee } from '../types/index.ts'
import type {
  EmployeeMonitoringDashboard,
  EmployeePerformanceSummary,
} from '../types/monitoring.ts'
import {
  formatDurationSeconds,
  monitoringService,
} from '../services/monitoringService.ts'
import { today } from '../services/api.ts'
import './MonitoringPages.css'

interface ProductivityDashboardPageProps {
  employees: Employee[]
}

function addDays(isoDate: string, days: number): string {
  const dt = new Date(`${isoDate}T00:00:00`)
  dt.setDate(dt.getDate() + days)
  return dt.toISOString().slice(0, 10)
}

export function ProductivityDashboardPage({ employees }: ProductivityDashboardPageProps) {
  const [employeeId, setEmployeeId] = useState<string>(
    employees[0] ? String(employees[0].id) : '',
  )
  const [mode, setMode] = useState<'daily' | 'range'>('daily')
  const [date, setDate] = useState<string>(today())
  const [from, setFrom] = useState<string>(addDays(today(), -6))
  const [to, setTo] = useState<string>(today())
  const [daily, setDaily] = useState<EmployeePerformanceSummary | null>(null)
  const [dashboard, setDashboard] = useState<EmployeeMonitoringDashboard | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!employeeId && employees.length > 0) {
      setEmployeeId(String(employees[0].id))
    }
  }, [employees, employeeId])

  const loadData = useCallback(async () => {
    if (!employeeId) return
    setLoading(true)
    setError('')
    try {
      const id = Number(employeeId)
      if (mode === 'daily') {
        const summary = await monitoringService.getEmployeeShiftPerformance(id, date)
        setDaily(summary)
      } else {
        const data = await monitoringService.getEmployeeDashboard(id, from, to)
        setDashboard(data)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load productivity metrics.')
    } finally {
      setLoading(false)
    }
  }, [employeeId, mode, date, from, to])

  useEffect(() => {
    if (employeeId) {
      void loadData()
    }
  }, [employeeId, mode, date, from, to, loadData])

  const rangeTotals = useMemo(() => {
    const rows = dashboard?.dailyPerformance ?? []
    const productive = rows.reduce((s, r) => s + r.productiveSeconds, 0)
    const unproductive = rows.reduce((s, r) => s + r.unproductiveSeconds, 0)
    const neutral = rows.reduce((s, r) => s + r.neutralSeconds, 0)
    const unclassified = rows.reduce((s, r) => s + r.unclassifiedSeconds, 0)
    const idle = rows.reduce((s, r) => s + r.idleSeconds, 0)
    const unobserved = rows.reduce((s, r) => s + r.unobservedSeconds, 0)
    const active = rows.reduce((s, r) => s + r.activeSeconds, 0)
    const shift = rows.reduce((s, r) => s + r.totalShiftSeconds, 0)
    const classified = productive + unproductive + neutral
    return {
      productive,
      unproductive,
      neutral,
      unclassified,
      idle,
      unobserved,
      active,
      tracked: active + idle,
      shift,
      coveragePct: active > 0 ? Math.round((classified / active) * 10000) / 100 : 0,
      activeProdPct:
        active > 0 && classified > 0
          ? Math.round((productive / active) * 10000) / 100
          : null,
      shiftProdPct: shift > 0 ? Math.round((productive / shift) * 10000) / 100 : 0,
    }
  }, [dashboard])

  const currentTotals =
    mode === 'daily' && daily
      ? {
          productive: daily.productiveSeconds,
          unproductive: daily.unproductiveSeconds,
          neutral: daily.neutralSeconds,
          unclassified: daily.unclassifiedSeconds,
          idle: daily.idleSeconds,
          unobserved: daily.unobservedSeconds,
          active: daily.activeSeconds,
          tracked: daily.totalTrackedSeconds,
          shift: daily.totalShiftSeconds,
          coveragePct: daily.classificationCoveragePercentage,
          activeProdPct: daily.productiveActivePercentage,
          shiftProdPct: daily.productivityScorePercentage,
        }
      : rangeTotals

  const barDenom = Math.max(
    1,
    currentTotals.productive +
      currentTotals.unproductive +
      currentTotals.neutral +
      currentTotals.unclassified +
      currentTotals.idle +
      currentTotals.unobserved,
  )

  const maxTopDuration = Math.max(
    1,
    ...(daily?.topApplicationsAndWebsites.map((t) => t.durationSeconds) ?? [1]),
  )

  return (
    <div className="mon-page">
      <div className="mon-card">
        <div className="mon-card-header">
          <div>
            <h3>Productivity Analytics</h3>
            <p className="mon-subtitle">
              Shift-aware breakdown of active, productive, unproductive, neutral, unclassified, idle, and unobserved time (IST).
            </p>
          </div>
          {mode === 'daily' && daily && (
            <span className="mon-badge mon-badge-neutral">
              Shift: {daily.shiftStatus}
            </span>
          )}
          {mode === 'range' && dashboard && (
            <span className="mon-badge mon-badge-neutral">
              {dashboard.shiftName || 'No Shift'} · {dashboard.department || 'General'}
            </span>
          )}
        </div>

        <div className="mon-tabs" style={{ marginBottom: '1rem' }}>
          <button
            type="button"
            className={`mon-tab ${mode === 'daily' ? 'active' : ''}`}
            onClick={() => setMode('daily')}
          >
            Daily Shift View
          </button>
          <button
            type="button"
            className={`mon-tab ${mode === 'range' ? 'active' : ''}`}
            onClick={() => setMode('range')}
          >
            Date Range / Weekly
          </button>
        </div>

        <div className="mon-filters">
          <div className="mon-field" style={{ minWidth: 230 }}>
            <label htmlFor="prod-emp">Employee</label>
            <select
              id="prod-emp"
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

          {mode === 'daily' ? (
            <div className="mon-field">
              <label htmlFor="prod-date">Date</label>
              <input
                id="prod-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          ) : (
            <>
              <div className="mon-field">
                <label htmlFor="prod-from">From</label>
                <input
                  id="prod-from"
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </div>
              <div className="mon-field">
                <label htmlFor="prod-to">To (max 90 days)</label>
                <input
                  id="prod-to"
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
            </>
          )}

          <button
            type="button"
            className="mon-btn mon-btn-primary"
            disabled={loading || !employeeId}
            onClick={() => void loadData()}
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

      {/* KPI Grid */}
      <div className="mon-kpi-grid">
        <div className="mon-kpi">
          <div className="mon-kpi-label">Productivity (of Shift)</div>
          <div className="mon-kpi-value">{currentTotals.shiftProdPct}%</div>
          <div className="mon-kpi-sub">
            Shift target: {formatDurationSeconds(currentTotals.shift)}
          </div>
        </div>
        <div className="mon-kpi">
          <div className="mon-kpi-label">Productivity (of Active)</div>
          <div className="mon-kpi-value">
            {currentTotals.activeProdPct !== null ? `${currentTotals.activeProdPct}%` : '—'}
          </div>
          <div className="mon-kpi-sub">
            Active: {formatDurationSeconds(currentTotals.active)}
          </div>
        </div>
        <div className="mon-kpi">
          <div className="mon-kpi-label">Productive Time</div>
          <div className="mon-kpi-value" style={{ color: '#15803d' }}>
            {formatDurationSeconds(currentTotals.productive)}
          </div>
          <div className="mon-kpi-sub">
            Tracked: {formatDurationSeconds(currentTotals.tracked)}
          </div>
        </div>
        <div className="mon-kpi">
          <div className="mon-kpi-label">Unproductive Time</div>
          <div className="mon-kpi-value" style={{ color: '#b91c1c' }}>
            {formatDurationSeconds(currentTotals.unproductive)}
          </div>
          <div className="mon-kpi-sub">
            Neutral: {formatDurationSeconds(currentTotals.neutral)}
          </div>
        </div>
        <div className="mon-kpi">
          <div className="mon-kpi-label">Idle Time</div>
          <div className="mon-kpi-value" style={{ color: '#b45309' }}>
            {formatDurationSeconds(currentTotals.idle)}
          </div>
          <div className="mon-kpi-sub">
            Unobserved: {formatDurationSeconds(currentTotals.unobserved)}
          </div>
        </div>
        <div className="mon-kpi">
          <div className="mon-kpi-label">Rule Coverage</div>
          <div className="mon-kpi-value">{currentTotals.coveragePct}%</div>
          <div className="mon-kpi-sub">
            Unclassified: {formatDurationSeconds(currentTotals.unclassified)}
          </div>
        </div>
      </div>

      {/* Explainable Time Distribution */}
      <div className="mon-card">
        <div className="mon-card-header">
          <div>
            <h3>Time Distribution Breakdown</h3>
            <p className="mon-subtitle">
              All segments are reconciled without double-counting overlapping intervals.
            </p>
          </div>
        </div>

        <div className="mon-stacked-bar" aria-label="Time distribution bar">
          <div
            className="mon-seg-productive"
            style={{ width: `${(currentTotals.productive / barDenom) * 100}%` }}
            title={`Productive: ${formatDurationSeconds(currentTotals.productive)}`}
          />
          <div
            className="mon-seg-unproductive"
            style={{ width: `${(currentTotals.unproductive / barDenom) * 100}%` }}
            title={`Unproductive: ${formatDurationSeconds(currentTotals.unproductive)}`}
          />
          <div
            className="mon-seg-neutral"
            style={{ width: `${(currentTotals.neutral / barDenom) * 100}%` }}
            title={`Neutral: ${formatDurationSeconds(currentTotals.neutral)}`}
          />
          <div
            className="mon-seg-unclassified"
            style={{ width: `${(currentTotals.unclassified / barDenom) * 100}%` }}
            title={`Unclassified: ${formatDurationSeconds(currentTotals.unclassified)}`}
          />
          <div
            className="mon-seg-idle"
            style={{ width: `${(currentTotals.idle / barDenom) * 100}%` }}
            title={`Idle: ${formatDurationSeconds(currentTotals.idle)}`}
          />
          <div
            className="mon-seg-unobserved"
            style={{ width: `${(currentTotals.unobserved / barDenom) * 100}%` }}
            title={`Unobserved: ${formatDurationSeconds(currentTotals.unobserved)}`}
          />
        </div>

        <div className="mon-legend">
          <span className="mon-legend-item">
            <span className="mon-legend-dot mon-seg-productive" />
            Productive ({formatDurationSeconds(currentTotals.productive)})
          </span>
          <span className="mon-legend-item">
            <span className="mon-legend-dot mon-seg-unproductive" />
            Unproductive ({formatDurationSeconds(currentTotals.unproductive)})
          </span>
          <span className="mon-legend-item">
            <span className="mon-legend-dot mon-seg-neutral" />
            Neutral ({formatDurationSeconds(currentTotals.neutral)})
          </span>
          <span className="mon-legend-item">
            <span className="mon-legend-dot mon-seg-unclassified" />
            Unclassified ({formatDurationSeconds(currentTotals.unclassified)})
          </span>
          <span className="mon-legend-item">
            <span className="mon-legend-dot mon-seg-idle" />
            Idle ({formatDurationSeconds(currentTotals.idle)})
          </span>
          <span className="mon-legend-item">
            <span className="mon-legend-dot mon-seg-unobserved" />
            Unobserved ({formatDurationSeconds(currentTotals.unobserved)})
          </span>
        </div>
      </div>

      {/* Mode-specific detail section */}
      {mode === 'daily' ? (
        <div className="mon-card">
          <div className="mon-card-header">
            <div>
              <h3>Top Applications &amp; Websites</h3>
              <p className="mon-subtitle">
                Shown separately as distinct breakdowns; their sum should not be treated as total active time.
              </p>
            </div>
          </div>

          {!daily || daily.topApplicationsAndWebsites.length === 0 ? (
            <div className="mon-empty">No application or website activity recorded for this shift.</div>
          ) : (
            <div className="mon-usage-list">
              {daily.topApplicationsAndWebsites.map((item) => (
                <div key={`${item.type}-${item.name}`} className="mon-usage-row">
                  <div className="mon-usage-meta">
                    <span>
                      {item.name}{' '}
                      <span
                        className={`mon-badge ${
                          item.type === 'Website' ? 'mon-badge-neutral' : 'mon-badge-unclassified'
                        }`}
                      >
                        {item.type}
                      </span>
                    </span>
                    <strong>{formatDurationSeconds(item.durationSeconds)}</strong>
                  </div>
                  <div className="mon-usage-track">
                    <div
                      className={`mon-usage-fill ${
                        item.type === 'Website' ? 'mon-usage-fill-web' : ''
                      }`}
                      style={{ width: `${(item.durationSeconds / maxTopDuration) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="mon-card">
          <div className="mon-card-header">
            <h3>Daily Breakdown</h3>
          </div>
          {!dashboard || dashboard.dailyPerformance.length === 0 ? (
            <div className="mon-empty">No data found for the selected date range.</div>
          ) : (
            <div className="mon-table-wrap">
              <table className="mon-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Status</th>
                    <th>Active</th>
                    <th>Productive</th>
                    <th>Unproductive</th>
                    <th>Neutral</th>
                    <th>Unclassified</th>
                    <th>Idle</th>
                    <th>Coverage</th>
                    <th>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboard.dailyPerformance.map((row) => (
                    <tr key={row.date}>
                      <td>{row.date.slice(0, 10)}</td>
                      <td>{row.shiftStatus}</td>
                      <td>{formatDurationSeconds(row.activeSeconds)}</td>
                      <td>{formatDurationSeconds(row.productiveSeconds)}</td>
                      <td>{formatDurationSeconds(row.unproductiveSeconds)}</td>
                      <td>{formatDurationSeconds(row.neutralSeconds)}</td>
                      <td>{formatDurationSeconds(row.unclassifiedSeconds)}</td>
                      <td>{formatDurationSeconds(row.idleSeconds)}</td>
                      <td>{row.classificationCoveragePercentage}%</td>
                      <td>
                        <strong>{row.productivityScorePercentage}%</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
