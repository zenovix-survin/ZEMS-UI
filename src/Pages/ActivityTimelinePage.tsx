import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Employee } from '../types/index.ts'
import type {
  EmployeeActivityLogItem,
  EmployeeTimeline,
  EmployeeUsageSummary,
} from '../types/monitoring.ts'
import {
  formatDurationSeconds,
  formatIstTime,
  getHostLabel,
  monitoringService,
} from '../services/monitoringService.ts'
import { today } from '../services/api.ts'
import './MonitoringPages.css'

interface ActivityTimelinePageProps {
  employees: Employee[]
}

function categoryBadgeClass(category: string, activityType?: string): string {
  if ((activityType ?? '').toLowerCase() === 'idle') return 'mon-badge mon-badge-idle'
  switch (category.toLowerCase()) {
    case 'productive':
      return 'mon-badge mon-badge-productive'
    case 'unproductive':
      return 'mon-badge mon-badge-unproductive'
    case 'neutral':
      return 'mon-badge mon-badge-neutral'
    case 'screenshot':
      return 'mon-badge mon-badge-screenshot'
    default:
      return 'mon-badge mon-badge-unclassified'
  }
}

export function ActivityTimelinePage({ employees }: ActivityTimelinePageProps) {
  const [employeeId, setEmployeeId] = useState<string>(
    employees[0] ? String(employees[0].id) : '',
  )
  const [date, setDate] = useState<string>(today())
  const [tab, setTab] = useState<'activities' | 'timeline' | 'usage'>('activities')
  const [categoryFilter, setCategoryFilter] = useState<string>('All')
  const [activities, setActivities] = useState<EmployeeActivityLogItem[]>([])
  const [timeline, setTimeline] = useState<EmployeeTimeline | null>(null)
  const [usage, setUsage] = useState<EmployeeUsageSummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!employeeId && employees.length > 0) {
      setEmployeeId(String(employees[0].id))
    }
  }, [employees, employeeId])

  const loadData = useCallback(async () => {
    if (!employeeId || !date) return
    setLoading(true)
    setError('')
    try {
      const id = Number(employeeId)
      const [actList, tl, us] = await Promise.all([
        monitoringService.getEmployeeActivities(id, date),
        monitoringService.getEmployeeTimeline(id, date),
        monitoringService.getEmployeeUsageSummary(id, date),
      ])
      setActivities(actList)
      setTimeline(tl)
      setUsage(us)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to load activity data.')
    } finally {
      setLoading(false)
    }
  }, [employeeId, date])

  useEffect(() => {
    if (employeeId && date) {
      void loadData()
    }
  }, [employeeId, date, loadData])

  const filteredActivities = useMemo(() => {
    if (categoryFilter === 'All') return activities
    if (categoryFilter === 'Idle') {
      return activities.filter((a) => a.activityType.toLowerCase() === 'idle')
    }
    return activities.filter(
      (a) =>
        a.activityType.toLowerCase() !== 'idle' &&
        a.productivityCategory.toLowerCase() === categoryFilter.toLowerCase(),
    )
  }, [activities, categoryFilter])

  const maxAppDuration = Math.max(
    1,
    ...(usage?.applications.map((a) => a.durationSeconds) ?? [1]),
  )
  const maxWebDuration = Math.max(
    1,
    ...(usage?.websites.map((w) => w.durationSeconds) ?? [1]),
  )

  return (
    <div className="mon-page">
      <div className="mon-card">
        <div className="mon-card-header">
          <div>
            <h3>Activity Logs &amp; Timeline</h3>
            <p className="mon-subtitle">
              Inspect foreground applications, websites, idle intervals, and chronological events.
            </p>
          </div>
          <span className="mon-badge mon-badge-neutral">
            {filteredActivities.length} record{filteredActivities.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="mon-filters">
          <div className="mon-field" style={{ minWidth: 230 }}>
            <label htmlFor="act-emp">Employee</label>
            <select
              id="act-emp"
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
            <label htmlFor="act-date">Date</label>
            <input
              id="act-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div className="mon-field">
            <label htmlFor="act-cat">Category</label>
            <select
              id="act-cat"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              <option value="Productive">Productive</option>
              <option value="Unproductive">Unproductive</option>
              <option value="Neutral">Neutral</option>
              <option value="Unclassified">Unclassified</option>
              <option value="Idle">Idle</option>
            </select>
          </div>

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

      <div className="mon-card">
        <div className="mon-tabs" style={{ marginBottom: '1rem' }}>
          <button
            type="button"
            className={`mon-tab ${tab === 'activities' ? 'active' : ''}`}
            onClick={() => setTab('activities')}
          >
            Activity Logs ({filteredActivities.length})
          </button>
          <button
            type="button"
            className={`mon-tab ${tab === 'timeline' ? 'active' : ''}`}
            onClick={() => setTab('timeline')}
          >
            Chronological Timeline ({timeline?.events.length ?? 0})
          </button>
          <button
            type="button"
            className={`mon-tab ${tab === 'usage' ? 'active' : ''}`}
            onClick={() => setTab('usage')}
          >
            Top Apps &amp; Websites
          </button>
        </div>

        {loading && activities.length === 0 ? (
          <div className="mon-empty">Loading activity data...</div>
        ) : tab === 'activities' ? (
          filteredActivities.length === 0 ? (
            <div className="mon-empty">No activity logs match the current filter.</div>
          ) : (
            <div className="mon-table-wrap">
              <table className="mon-table">
                <thead>
                  <tr>
                    <th>Start (IST)</th>
                    <th>End (IST)</th>
                    <th>Duration</th>
                    <th>Type</th>
                    <th>Application / Domain</th>
                    <th>Window Title</th>
                    <th>Category</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredActivities.map((item) => (
                    <tr key={item.id}>
                      <td>{formatIstTime(item.startedAtUtc)}</td>
                      <td>{item.endedAtUtc ? formatIstTime(item.endedAtUtc) : '—'}</td>
                      <td>{formatDurationSeconds(item.durationSeconds)}</td>
                      <td>{item.activityType}</td>
                      <td className="mon-truncate" title={item.websiteUrl || item.applicationName || ''}>
                        {item.websiteUrl ? getHostLabel(item.websiteUrl) : item.applicationName || '—'}
                      </td>
                      <td className="mon-truncate" title={item.windowTitle || ''}>
                        {item.windowTitle || '—'}
                      </td>
                      <td>
                        <span className={categoryBadgeClass(item.productivityCategory, item.activityType)}>
                          {item.activityType.toLowerCase() === 'idle' ? 'Idle' : item.productivityCategory}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === 'timeline' ? (
          !timeline || timeline.events.length === 0 ? (
            <div className="mon-empty">No timeline events found for this date.</div>
          ) : (
            <div className="mon-table-wrap">
              <table className="mon-table">
                <thead>
                  <tr>
                    <th>Time (IST)</th>
                    <th>Event</th>
                    <th>Title</th>
                    <th>Details</th>
                    <th>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {timeline.events.map((ev, idx) => (
                    <tr key={`${ev.occurredAtUtc}-${idx}`}>
                      <td>{formatIstTime(ev.occurredAtUtc)}</td>
                      <td>
                        <span className={categoryBadgeClass(ev.eventType, ev.eventType)}>
                          {ev.eventType}
                        </span>
                      </td>
                      <td className="mon-truncate" title={ev.title}>
                        {ev.websiteUrl ? getHostLabel(ev.websiteUrl) : ev.title}
                      </td>
                      <td className="mon-truncate" title={ev.description || ''}>
                        {ev.description || (ev.screenshotId ? `Screenshot #${ev.screenshotId}` : '—')}
                      </td>
                      <td>{ev.durationSeconds ? formatDurationSeconds(ev.durationSeconds) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="mon-two-col">
            <div>
              <h3 style={{ marginTop: 0, fontSize: '0.95rem' }}>Applications</h3>
              {!usage || usage.applications.length === 0 ? (
                <div className="mon-empty">No application usage recorded.</div>
              ) : (
                <div className="mon-usage-list">
                  {usage.applications.slice(0, 12).map((app) => (
                    <div key={app.name} className="mon-usage-row">
                      <div className="mon-usage-meta">
                        <span>{app.name}</span>
                        <strong>{formatDurationSeconds(app.durationSeconds)}</strong>
                      </div>
                      <div className="mon-usage-track">
                        <div
                          className="mon-usage-fill"
                          style={{ width: `${(app.durationSeconds / maxAppDuration) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h3 style={{ marginTop: 0, fontSize: '0.95rem' }}>Websites</h3>
              {!usage || usage.websites.length === 0 ? (
                <div className="mon-empty">No website usage recorded.</div>
              ) : (
                <div className="mon-usage-list">
                  {usage.websites.slice(0, 12).map((site) => (
                    <div key={site.name} className="mon-usage-row">
                      <div className="mon-usage-meta">
                        <span className="mon-truncate" title={site.name}>
                          {getHostLabel(site.name)}
                        </span>
                        <strong>{formatDurationSeconds(site.durationSeconds)}</strong>
                      </div>
                      <div className="mon-usage-track">
                        <div
                          className="mon-usage-fill mon-usage-fill-web"
                          style={{ width: `${(site.durationSeconds / maxWebDuration) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
