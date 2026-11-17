import { useEffect, useState, useMemo } from 'react'
import type {
  HolidayResponseDto,
  CreateHolidayDto,
} from '../../types/index.ts'
import {
  api,
  today,
  formatDate,
} from '../../services/api.ts'
import {
  CalendarIcon,
  PlusIcon,
  TrashIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  CloseIcon,
  FilterIcon,
} from '../common/Icons.tsx'

export function AdminHolidays() {
  const [holidays, setHolidays] = useState<HolidayResponseDto[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Year filter
  const currentYear = new Date().getFullYear()
  const [selectedYear, setSelectedYear] = useState<string>(String(currentYear))

  // Add Holiday Modal State
  const [showAddModal, setShowAddModal] = useState(false)
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(today())
  const [type, setType] = useState<'Company' | 'Public'>('Company')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadHolidays = async () => {
    setLoading(true)
    setError('')
    try {
      const yearParam = selectedYear === 'All' ? null : Number(selectedYear)
      const data = await api.getHolidays(yearParam)
      setHolidays(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load company holidays')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadHolidays()
  }, [selectedYear])

  // Filtered list
  const filteredHolidays = useMemo(() => {
    return [...holidays].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
  }, [holidays])

  // Stats
  const stats = useMemo(() => {
    const total = holidays.length
    const company = holidays.filter((h) => h.type?.toLowerCase() === 'company').length
    const publicHol = holidays.filter((h) => h.type?.toLowerCase() === 'public').length
    return { total, company, publicHol }
  }, [holidays])

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('Please provide a title for the holiday.')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      const dateObj = new Date(date)
      const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'long' })
      const dto: CreateHolidayDto = {
        title: title.trim(),
        date,
        day: dayName,
        type,
        description: description.trim() || undefined,
      }

      await api.createHoliday(dto)
      setSuccess(`Holiday "${title.trim()}" added successfully!`)
      setShowAddModal(false)
      setTitle('')
      setDescription('')
      setDate(today())
      await loadHolidays()
      setTimeout(() => setSuccess(''), 5000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add holiday')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteHoliday = async (holiday: HolidayResponseDto) => {
    if (!window.confirm(`Are you sure you want to remove the holiday "${holiday.title}" (${formatDate(holiday.date)})?`)) {
      return
    }

    try {
      await api.deleteHoliday(holiday.id)
      setSuccess(`Holiday "${holiday.title}" removed.`)
      await loadHolidays()
      setTimeout(() => setSuccess(''), 5000)
    } catch {
      setError('Could not delete holiday.')
    }
  }

  return (
    <div className="section-container admin-holidays-management">
      {/* Header */}
      <div className="leaves-header-card">
        <div>
          <h2>
            <CalendarIcon size={22} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
            Organization Holiday Calendar Management
          </h2>
          <p>Configure public & company holidays across the calendar year for attendance planning</p>
        </div>
        <button
          type="button"
          className="primary"
          onClick={() => {
            setShowAddModal(true)
            setError('')
          }}
        >
          <PlusIcon size={16} />
          <span>Add New Holiday</span>
        </button>
      </div>

      {success && (
        <div className="alert success">
          <CheckCircleIcon size={16} />
          <span>{success}</span>
          <button onClick={() => setSuccess('')}>Dismiss</button>
        </div>
      )}

      {error && (
        <div className="alert error">
          <AlertCircleIcon size={16} />
          <span>{error}</span>
          <button onClick={() => setError('')}>Dismiss</button>
        </div>
      )}

      {/* Metrics */}
      <div className="stats">
        <div className="stat-card">
          <span>Total Holidays</span>
          <strong>{stats.total}</strong>
          <small>{selectedYear === 'All' ? 'All recorded years' : `In Year ${selectedYear}`}</small>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #0284c7' }}>
          <span>Company Holidays</span>
          <strong style={{ color: '#0369a1' }}>{stats.company}</strong>
          <small>Corporate designated offs</small>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #10b981' }}>
          <span>Public Holidays</span>
          <strong style={{ color: '#047857' }}>{stats.publicHol}</strong>
          <small>National & Gazetted holidays</small>
        </div>
      </div>

      {/* Panel with Year Selector and Holiday Table */}
      <div className="panel" style={{ marginTop: '24px' }}>
        <div className="panel-heading" style={{ flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h3>Company Holiday Schedule</h3>
            <p>{filteredHolidays.length} holiday(s) declared</p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="filter-select-box">
              <FilterIcon size={14} />
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
              >
                <option value="All">All Years</option>
                <option value={String(currentYear - 1)}>{currentYear - 1}</option>
                <option value={String(currentYear)}>{currentYear}</option>
                <option value={String(currentYear + 1)}>{currentYear + 1}</option>
              </select>
            </div>
            <button
              type="button"
              className="secondary"
              onClick={() => void loadHolidays()}
              disabled={loading}
              style={{ fontSize: '12px', padding: '6px 12px' }}
            >
              Refresh
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>DATE</th>
                <th>DAY</th>
                <th>HOLIDAY NAME</th>
                <th>TYPE</th>
                <th>DESCRIPTION / NOTES</th>
                <th style={{ textAlign: 'right' }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} className="empty">
                    Loading holiday schedule...
                  </td>
                </tr>
              )}
              {!loading && filteredHolidays.length === 0 && (
                <tr>
                  <td colSpan={6} className="empty">
                    No holidays listed for this selection. Click "Add New Holiday" above.
                  </td>
                </tr>
              )}
              {!loading &&
                filteredHolidays.map((h) => {
                  const isPublic = h.type?.toLowerCase() === 'public'
                  return (
                    <tr key={h.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div className="holiday-date-badge-small">
                            <span className="badge-month">
                              {new Date(h.date).toLocaleDateString('en-US', { month: 'short' })}
                            </span>
                            <span className="badge-day">{new Date(h.date).getDate()}</span>
                          </div>
                          <strong>{formatDate(h.date)}</strong>
                        </div>
                      </td>

                      <td>
                        <span style={{ color: '#475569', fontWeight: 500 }}>
                          {h.day || new Date(h.date).toLocaleDateString('en-US', { weekday: 'long' })}
                        </span>
                      </td>

                      <td>
                        <strong style={{ fontSize: '13.5px', color: '#0f172a' }}>{h.title}</strong>
                      </td>

                      <td>
                        <span className={`badge ${isPublic ? 'approved' : 'on-leave'}`}>
                          {h.type || 'Company'} Holiday
                        </span>
                      </td>

                      <td style={{ maxWidth: '280px', color: '#64748b', fontSize: '13px' }}>
                        {h.description || '—'}
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          className="secondary"
                          style={{
                            padding: '4px 10px',
                            fontSize: '11.5px',
                            color: '#dc2626',
                            borderColor: '#fca5a5',
                          }}
                          onClick={() => handleDeleteHoliday(h)}
                          title="Remove holiday from calendar"
                        >
                          <TrashIcon size={13} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                          Delete
                        </button>
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Holiday Modal */}
      {showAddModal && (
        <div className="modal-backdrop" onClick={() => setShowAddModal(false)}>
          <div
            className="modal-content"
            style={{ maxWidth: '480px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3>Add New Organization Holiday</h3>
                <small style={{ color: '#64748b' }}>
                  Declare a public or company holiday on the corporate calendar
                </small>
              </div>
              <button
                className="close-btn"
                onClick={() => setShowAddModal(false)}
                aria-label="Close"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <form onSubmit={handleAddHoliday} className="apply-leave-form">
              <div className="form-group-modal">
                <label>Holiday Title / Occasion *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Independence Day, Diwali, Annual Day"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="date-row">
                <div className="form-group-modal">
                  <label>Date *</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                  />
                </div>

                <div className="form-group-modal">
                  <label>Holiday Classification *</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as 'Company' | 'Public')}
                  >
                    <option value="Company">Company Holiday</option>
                    <option value="Public">Public / National Holiday</option>
                  </select>
                </div>
              </div>

              <div className="form-group-modal">
                <label>Description / Details (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="Additional information or corporate celebration notice..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={submitting}>
                  {submitting ? 'Saving...' : 'Save Holiday'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
