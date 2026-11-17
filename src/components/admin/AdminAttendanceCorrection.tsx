import { useEffect, useState, useMemo } from 'react'
import type { AttendanceCorrectionRequest, Employee } from '../../types/index.ts'
import { api, formatDate } from '../../services/api.ts'
import {
  SearchIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  CloseIcon,
  CheckIcon,
} from '../common/Icons.tsx'

interface AdminAttendanceCorrectionProps {
  employees: Employee[]
  onPendingCountChanged?: (count: number) => void
}

export function AdminAttendanceCorrection({
  employees,
  onPendingCountChanged,
}: AdminAttendanceCorrectionProps) {
  const [requests, setRequests] = useState<AttendanceCorrectionRequest[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('All')
  const [selectedEmpFilter, setSelectedEmpFilter] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState('')

  // Review Modal State
  const [reviewRequest, setReviewRequest] = useState<AttendanceCorrectionRequest | null>(null)
  const [reviewAction, setReviewAction] = useState<'Approve' | 'Reject' | null>(null)
  const [adminRemark, setAdminRemark] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const loadRequests = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.getAttendanceCorrections()
      setRequests(data)

      const pendingCount = data.filter(
        (r) => (r.status || '').toLowerCase() === 'pending',
      ).length
      onPendingCountChanged?.(pendingCount)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load punch correction requests')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadRequests()
  }, [])

  // Summary counts
  const totalCount = requests.length
  const pendingCount = requests.filter((r) => (r.status || '').toLowerCase() === 'pending').length
  const approvedCount = requests.filter((r) => (r.status || '').toLowerCase() === 'approved').length
  const rejectedCount = requests.filter((r) => (r.status || '').toLowerCase() === 'rejected').length

  // Filtered requests
  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      // Status filter
      if (statusFilter !== 'All') {
        if ((r.status || '').toLowerCase() !== statusFilter.toLowerCase()) {
          return false
        }
      }

      // Employee filter
      if (selectedEmpFilter !== 'All') {
        if (Number(r.employeeId) !== Number(selectedEmpFilter)) {
          return false
        }
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        const name = (r.employeeName || '').toLowerCase()
        const code = (r.employeeCode || '').toLowerCase()
        const reason = (r.reason || '').toLowerCase()
        const remark = (r.adminRemark || '').toLowerCase()
        const date = (r.date || '').toLowerCase()
        const attStatus = (r.attendanceStatus || '').toLowerCase()
        if (
          !name.includes(q) &&
          !code.includes(q) &&
          !reason.includes(q) &&
          !remark.includes(q) &&
          !date.includes(q) &&
          !attStatus.includes(q)
        ) {
          return false
        }
      }

      return true
    })
  }, [requests, statusFilter, selectedEmpFilter, searchQuery])

  // Open review action modal
  const handleOpenReview = (
    req: AttendanceCorrectionRequest,
    action: 'Approve' | 'Reject',
  ) => {
    setReviewRequest(req)
    setReviewAction(action)
    setAdminRemark(action === 'Approve' ? 'Approved by admin' : 'Rejected by admin')
    setError('')
  }

  // Submit approval or rejection
  const handleExecuteReview = async () => {
    if (!reviewRequest || !reviewAction) return

    setSubmitting(true)
    setError('')
    try {
      if (reviewAction === 'Approve') {
        await api.approveAttendanceCorrection(reviewRequest.id, adminRemark)
        setSuccess(`Correction request for ${reviewRequest.employeeName || reviewRequest.employeeCode} approved successfully.`)
      } else {
        await api.rejectAttendanceCorrection(reviewRequest.id, adminRemark)
        setSuccess(`Correction request for ${reviewRequest.employeeName || reviewRequest.employeeCode} rejected.`)
      }

      setReviewRequest(null)
      setReviewAction(null)
      await loadRequests()
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${reviewAction.toLowerCase()} request.`)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="section-container">
      {/* Top Welcome / Header */}
      <div className="welcome" style={{ marginBottom: '16px' }}>
        <div>
          <h2>Punch Correction Requests</h2>
          <p>Review and verify employee attendance correction requests, check justifications, and approve or reject.</p>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() => void loadRequests()}
          disabled={loading}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          {loading ? 'Refreshing...' : 'Refresh Requests'}
        </button>
      </div>

      {success && (
        <div className="alert success" style={{ marginBottom: '16px' }}>
          <CheckCircleIcon size={16} />
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess('')}>
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="alert error" style={{ marginBottom: '16px' }}>
          <AlertCircleIcon size={16} />
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>
            Dismiss
          </button>
        </div>
      )}

      {/* Metric Cards */}
      <div className="stats" style={{ marginBottom: '20px' }}>
        <div className="stat-card" style={{ cursor: 'pointer' }} onClick={() => setStatusFilter('All')}>
          <span>Total Requests</span>
          <strong>{totalCount}</strong>
        </div>
        <div
          className="stat-card"
          style={{
            cursor: 'pointer',
            borderLeft: '4px solid #f59e0b',
            background: statusFilter === 'Pending' ? '#fffbeb' : undefined,
          }}
          onClick={() => setStatusFilter('Pending')}
        >
          <span>Pending Review</span>
          <strong style={{ color: '#b45309' }}>{pendingCount}</strong>
        </div>
        <div
          className="stat-card"
          style={{
            cursor: 'pointer',
            borderLeft: '4px solid #10b981',
            background: statusFilter === 'Approved' ? '#ecfdf5' : undefined,
          }}
          onClick={() => setStatusFilter('Approved')}
        >
          <span>Approved</span>
          <strong style={{ color: '#047857' }}>{approvedCount}</strong>
        </div>
        <div
          className="stat-card"
          style={{
            cursor: 'pointer',
            borderLeft: '4px solid #ef4444',
            background: statusFilter === 'Rejected' ? '#fef2f2' : undefined,
          }}
          onClick={() => setStatusFilter('Rejected')}
        >
          <span>Rejected</span>
          <strong style={{ color: '#b91c1c' }}>{rejectedCount}</strong>
        </div>
      </div>

      {/* Main Request Panel */}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h3>All Punch Correction Requests</h3>
            <p>Showing {filteredRequests.length} requests matching filters</p>
          </div>
        </div>

        {/* Filters */}
        <div className="filters" style={{ flexWrap: 'wrap', gap: '12px' }}>
          {/* Search Box */}
          <label style={{ flex: '1 1 240px', minWidth: '220px' }}>
            Search Requests
            <div style={{ position: 'relative', marginTop: '4px' }}>
              <input
                type="text"
                placeholder="Search employee, reason, date..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%',
                  padding: '7px 10px 7px 32px',
                  boxSizing: 'border-box',
                }}
              />
              <span style={{ position: 'absolute', left: '10px', top: '9px', color: '#94a3b8' }}>
                <SearchIcon size={14} />
              </span>
            </div>
          </label>

          {/* Status Tabs */}
          <label>
            Filter by Status
            <div style={{ display: 'flex', gap: '4px', marginTop: '4px' }}>
              {(['All', 'Pending', 'Approved', 'Rejected'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  className={statusFilter === status ? 'primary' : 'secondary'}
                  style={{ padding: '6px 12px', fontSize: '12px' }}
                  onClick={() => setStatusFilter(status)}
                >
                  {status}
                </button>
              ))}
            </div>
          </label>

          {/* Employee Filter */}
          <label style={{ minWidth: '180px' }}>
            Employee
            <select
              value={selectedEmpFilter}
              onChange={(e) => setSelectedEmpFilter(e.target.value)}
              style={{ marginTop: '4px' }}
            >
              <option value="All">All Employees</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.employeeCode} — {e.fullName}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Table of Requests */}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>ATTENDANCE DATE</th>
                <th>ATTENDANCE STATUS</th>
                <th>EMPLOYEE REASON</th>
                <th>SUBMITTED ON</th>
                <th>STATUS</th>
                <th>ADMIN REMARK</th>
                <th style={{ textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={8} className="empty">
                    Loading correction requests...
                  </td>
                </tr>
              )}
              {!loading && filteredRequests.length === 0 && (
                <tr>
                  <td colSpan={8} className="empty">
                    {requests.length === 0
                      ? 'No punch correction requests found in the system.'
                      : 'No requests matching your active filter criteria.'}
                  </td>
                </tr>
              )}
              {!loading &&
                filteredRequests.map((req) => {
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

                  const isPending = s === 'pending'

                  return (
                    <tr key={req.id}>
                      <td>
                        <strong>{req.employeeName || 'Staff Member'}</strong>
                        <span className="subtext">{req.employeeCode}</span>
                      </td>
                      <td>
                        <strong>{formatDate(req.date)}</strong>
                        <span className="subtext">
                          {new Date(req.date).toLocaleDateString('en-US', { weekday: 'short' })}
                        </span>
                      </td>
                      <td>
                        {req.attendanceStatus ? (
                          <span
                            className="badge"
                            style={{
                              background: '#f1f5f9',
                              color: '#334155',
                              border: '1px solid #cbd5e1',
                              fontSize: '11px',
                            }}
                          >
                            {req.attendanceStatus}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>—</span>
                        )}
                      </td>
                      <td style={{ maxWidth: '280px' }}>
                        <span
                          style={{
                            fontSize: '13px',
                            color: '#1e293b',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                          title={req.reason}
                        >
                          {req.reason}
                        </span>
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
                          {req.adminRemark || '—'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {isPending ? (
                          <div
                            style={{
                              display: 'inline-flex',
                              gap: '6px',
                              justifyContent: 'flex-end',
                            }}
                          >
                            <button
                              type="button"
                              className="primary"
                              style={{
                                padding: '4px 10px',
                                fontSize: '12px',
                                background: '#10b981',
                                borderColor: '#10b981',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                              onClick={() => handleOpenReview(req, 'Approve')}
                            >
                              <CheckIcon size={14} />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              className="secondary"
                              style={{
                                padding: '4px 10px',
                                fontSize: '12px',
                                color: '#ef4444',
                                borderColor: '#fca5a5',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                              onClick={() => handleOpenReview(req, 'Reject')}
                            >
                              <CloseIcon size={14} />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span style={{ fontSize: '12px', color: '#94a3b8', fontWeight: 500 }}>
                            Reviewed
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Review Modal (Approve / Reject) */}
      {reviewRequest && reviewAction && (
        <div className="modal-overlay" onClick={() => setReviewRequest(null)}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '520px' }}
          >
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>
                  {reviewAction === 'Approve' ? 'Approve Punch Correction' : 'Reject Punch Correction'}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#64748b' }}>
                  {reviewAction === 'Approve'
                    ? 'Approve this request and update attendance records.'
                    : 'Provide rejection feedback to the employee.'}
                </p>
              </div>
              <button
                type="button"
                className="close-btn"
                onClick={() => setReviewRequest(null)}
              >
                <CloseIcon size={16} />
              </button>
            </div>

            {/* Request Summary Box */}
            <div
              style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '8px',
                padding: '14px',
                margin: '16px 0',
                fontSize: '13px',
              }}
            >
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '8px',
                  marginBottom: '10px',
                }}
              >
                <div>
                  <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>
                    EMPLOYEE
                  </span>
                  <strong>{reviewRequest.employeeName || 'Staff Member'}</strong> ({reviewRequest.employeeCode})
                </div>
                <div>
                  <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>
                    ATTENDANCE DATE
                  </span>
                  <strong>{formatDate(reviewRequest.date)}</strong>
                </div>
              </div>

              <div>
                <span style={{ color: '#64748b', fontSize: '11px', display: 'block' }}>
                  EMPLOYEE REASON
                </span>
                <p
                  style={{
                    margin: '4px 0 0',
                    background: '#ffffff',
                    padding: '8px 10px',
                    borderRadius: '6px',
                    border: '1px solid #e2e8f0',
                    color: '#1e293b',
                  }}
                >
                  {reviewRequest.reason}
                </p>
              </div>
            </div>

            {/* Remark Form */}
            <div>
              <label
                htmlFor="admin-remark"
                style={{
                  display: 'block',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#334155',
                  marginBottom: '6px',
                }}
              >
                Administrator Remarks
              </label>
              <textarea
                id="admin-remark"
                rows={3}
                value={adminRemark}
                onChange={(e) => setAdminRemark(e.target.value)}
                placeholder="Enter feedback or resolution remarks for the employee..."
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  fontSize: '13px',
                  fontFamily: 'inherit',
                  resize: 'vertical',
                  boxSizing: 'border-box',
                }}
                disabled={submitting}
              />
            </div>

            {/* Modal Actions */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '10px',
                paddingTop: '16px',
                marginTop: '16px',
                borderTop: '1px solid #e2e8f0',
              }}
            >
              <button
                type="button"
                className="secondary"
                onClick={() => setReviewRequest(null)}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className={reviewAction === 'Approve' ? 'primary' : 'secondary'}
                style={{
                  background: reviewAction === 'Approve' ? '#10b981' : '#ef4444',
                  borderColor: reviewAction === 'Approve' ? '#10b981' : '#ef4444',
                  color: '#ffffff',
                  padding: '8px 16px',
                }}
                onClick={handleExecuteReview}
                disabled={submitting}
              >
                {submitting
                  ? 'Processing...'
                  : reviewAction === 'Approve'
                  ? 'Confirm Approval'
                  : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
