import { useState } from 'react'
import type { AttendanceCorrectionRequest } from '../../types/index.ts'
import { formatDate } from '../../services/api.ts'
import { CloseIcon, SearchIcon, FilterIcon } from '../common/Icons.tsx'

interface EmployeeCorrectionHistoryModalProps {
  requests: AttendanceCorrectionRequest[]
  onClose: () => void
  onRefresh: () => Promise<void>
}

export function EmployeeCorrectionHistoryModal({
  requests,
  onClose,
  onRefresh,
}: EmployeeCorrectionHistoryModalProps) {
  const [filter, setFilter] = useState<'All' | 'Pending' | 'Approved' | 'Rejected'>('All')
  const [search, setSearch] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await onRefresh()
    } finally {
      setRefreshing(false)
    }
  }

  const filtered = requests.filter((r) => {
    if (filter !== 'All' && r.status?.toLowerCase() !== filter.toLowerCase()) {
      return false
    }
    if (search.trim()) {
      const q = search.toLowerCase()
      const reason = (r.reason || '').toLowerCase()
      const date = (r.date || '').toLowerCase()
      const remark = (r.adminRemark || '').toLowerCase()
      if (!reason.includes(q) && !date.includes(q) && !remark.includes(q)) {
        return false
      }
    }
    return true
  })

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '850px', width: '90%' }}>
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>My Punch Correction Requests</h3>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#64748b' }}>
              Track the progress, status, and administrative feedback for your attendance correction submissions.
            </p>
          </div>
          <button type="button" className="close-btn" onClick={onClose}>
            <CloseIcon size={16} />
          </button>
        </div>

        {/* Controls */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '10px',
            alignItems: 'center',
            justifyContent: 'space-between',
            margin: '16px 0',
          }}
        >
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                placeholder="Search reason or date..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  padding: '6px 10px 6px 30px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '13px',
                }}
              />
              <span style={{ position: 'absolute', left: '8px', top: '8px', color: '#94a3b8' }}>
                <SearchIcon size={14} />
              </span>
            </div>

            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
              <FilterIcon size={14} style={{ color: '#64748b' }} />
              {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  className={filter === status ? 'primary' : 'secondary'}
                  style={{ padding: '4px 10px', fontSize: '12px' }}
                  onClick={() => setFilter(status)}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="secondary"
            onClick={handleRefresh}
            disabled={refreshing}
            style={{ fontSize: '12px', padding: '6px 12px' }}
          >
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {/* Table */}
        <div className="table-wrap" style={{ maxHeight: '400px', overflowY: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th>TARGET DATE</th>
                <th>REASON</th>
                <th>RAISED ON</th>
                <th>STATUS</th>
                <th>ADMIN REMARK</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="empty">
                    {requests.length === 0
                      ? 'No punch correction requests submitted yet.'
                      : 'No requests matching the selected filters.'}
                  </td>
                </tr>
              ) : (
                filtered.map((req) => {
                  const s = (req.status || 'Pending').toLowerCase()
                  const badgeClass =
                    s === 'approved' ? 'green' : s === 'rejected' ? 'red' : 'warning'

                  const raisedDateFormatted = req.raisedAtUtc
                    ? new Date(req.raisedAtUtc).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })
                    : '—'

                  return (
                    <tr key={req.id}>
                      <td>
                        <strong>{formatDate(req.date)}</strong>
                        <span className="subtext">
                          {new Date(req.date).toLocaleDateString('en-US', { weekday: 'short' })}
                        </span>
                      </td>
                      <td style={{ maxWidth: '280px' }}>
                        <span style={{ fontSize: '13px', color: '#1e293b' }}>{req.reason}</span>
                      </td>
                      <td>
                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                          {raisedDateFormatted}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${badgeClass}`}>{req.status || 'Pending'}</span>
                      </td>
                      <td>
                        <span
                          style={{
                            fontSize: '12px',
                            color: req.adminRemark ? '#0f172a' : '#94a3b8',
                            fontStyle: req.adminRemark ? 'normal' : 'italic',
                          }}
                        >
                          {req.adminRemark || 'No remarks provided'}
                        </span>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div style={{ textAlign: 'right', marginTop: '16px' }}>
          <button type="button" className="primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
