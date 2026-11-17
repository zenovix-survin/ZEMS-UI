import { useEffect, useState, useMemo } from 'react'
import type {
  LeaveResponseDto,
  Employee,
  User,
} from '../../types/index.ts'
import {
  api,
  formatDate,
  resolveDepartment,
} from '../../services/api.ts'
import {
  LeavesIcon,
  SearchIcon,
  FilterIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  CloseIcon,
  CheckIcon,
} from '../common/Icons.tsx'

interface AdminLeaveManagementProps {
  currentUser: User
  employees: Employee[]
  onRequestCountChanged?: (pendingCount: number) => void
}

export function AdminLeaveManagement({
  currentUser,
  employees,
  onRequestCountChanged,
}: AdminLeaveManagementProps) {
  const [requests, setRequests] = useState<LeaveResponseDto[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('All')
  const [selectedEmpFilter, setSelectedEmpFilter] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState('')

  // Action Modal State (Approve / Reject)
  const [activeModalRequest, setActiveModalRequest] = useState<LeaveResponseDto | null>(null)
  const [modalAction, setModalAction] = useState<'Approve' | 'Reject' | null>(null)
  const [actionRemarks, setActionRemarks] = useState('')
  const [actionSubmitting, setActionSubmitting] = useState(false)

  const loadRequests = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.getAllRequests()
      setRequests(data)

      const pending = data.filter((r) => String(r.status).toLowerCase() === 'pending').length
      onRequestCountChanged?.(pending)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load leave requests')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadRequests()
  }, [])

  // Filtered requests
  const filteredRequests = useMemo(() => {
    return requests.filter((r) => {
      // Status match
      if (statusFilter !== 'All') {
        if (String(r.status).toLowerCase() !== statusFilter.toLowerCase()) {
          return false
        }
      }

      // Employee match
      if (selectedEmpFilter !== 'All') {
        if (Number(r.employeeId) !== Number(selectedEmpFilter)) {
          return false
        }
      }

      // Search match
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim()
        const name = (r.employeeName || '').toLowerCase()
        const code = (r.employeeCode || '').toLowerCase()
        const reason = (r.reason || '').toLowerCase()
        const type = (r.leaveType || '').toLowerCase()
        const dept = (r.department || '').toLowerCase()
        if (!name.includes(q) && !code.includes(q) && !reason.includes(q) && !type.includes(q) && !dept.includes(q)) {
          return false
        }
      }

      return true
    })
  }, [requests, statusFilter, selectedEmpFilter, searchQuery])

  // Overview Counts
  const counts = useMemo(() => {
    return {
      total: requests.length,
      pending: requests.filter((r) => String(r.status).toLowerCase() === 'pending').length,
      approved: requests.filter((r) => String(r.status).toLowerCase() === 'approved').length,
      rejected: requests.filter((r) => String(r.status).toLowerCase() === 'rejected').length,
    }
  }, [requests])

  const openActionModal = (req: LeaveResponseDto, action: 'Approve' | 'Reject') => {
    setActiveModalRequest(req)
    setModalAction(action)
    setActionRemarks(action === 'Approve' ? 'Approved by administrator' : '')
  }

  const closeActionModal = () => {
    setActiveModalRequest(null)
    setModalAction(null)
    setActionRemarks('') 
  }

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeModalRequest || !modalAction) return

    if (modalAction === 'Reject' && !actionRemarks.trim()) {
      setError('Please provide a reason or remarks for rejecting this leave request.')
      return
    }

    setActionSubmitting(true)
    setError('')

    try {
      if (modalAction === 'Approve') {
        await api.approveLeave(activeModalRequest.id, currentUser.id, actionRemarks.trim())
        setSuccess(`Leave request for ${activeModalRequest.employeeName || 'employee'} has been approved.`)
      } else {
        await api.rejectLeave(activeModalRequest.id, currentUser.id, actionRemarks.trim())
        setSuccess(`Leave request for ${activeModalRequest.employeeName || 'employee'} has been rejected.`)
      }

      closeActionModal()
      await loadRequests()
      setTimeout(() => setSuccess(''), 5000)
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${modalAction.toLowerCase()} leave request`)
    } finally {
      setActionSubmitting(false)
    }
  }

  return (
    <div className="section-container admin-leave-management">
      {/* Top Banner */}
      <div className="leaves-header-card">
        <div>
          <h2>
            <LeavesIcon size={22} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
            Employee Leave Management & Approvals
          </h2>
          <p>Review raised leave requests, approve or reject applications, and provide administrator remarks</p>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() => void loadRequests()}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : '↻ Refresh Records'}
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

      {/* Metric Cards */}
      <div className="stats">
        <div className="stat-card">
          <span>Total Requests</span>
          <strong>{counts.total}</strong>
          <small>All-time leave applications</small>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #f59e0b' }}>
          <span>Pending Review</span>
          <strong style={{ color: '#d97706' }}>{counts.pending}</strong>
          <small>Awaiting admin decision</small>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #10b981' }}>
          <span>Approved</span>
          <strong style={{ color: '#16845b' }}>{counts.approved}</strong>
          <small>Granted leave requests</small>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #ef4444' }}>
          <span>Rejected </span>
          <strong style={{ color: '#c04444' }}>{counts.rejected}</strong>
          <small>Not approved by admin</small>
        </div>
      </div>

      {/* Main Panel with Filter Controls and Table */}
      <div className="panel" style={{ marginTop: '24px' }}>
        <div className="panel-heading" style={{ flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h3>All Raised Leave Requests</h3>
            <p>Showing {filteredRequests.length} of {requests.length} total request(s)</p>
          </div>

          {/* Filter Toolbar */}
          <div className="admin-leave-filters">
            {/* Search Box */}
            <div className="filter-search-box">
              <SearchIcon size={15} className="filter-search-icon" />
              <input
                type="text"
                placeholder="Search by employee, reason, type..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="clear-search-btn"
                  onClick={() => setSearchQuery('')}
                >
                  ✕
                </button>
              )}
            </div>

            {/* Status Filter */}
            <div className="filter-select-box">
              <FilterIcon size={14} />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                <option value="Pending">Pending Only</option>
                <option value="Approved">Approved Only</option>
                <option value="Rejected">Rejected Only</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>

            {/* Employee Filter */}
            <div className="filter-select-box">
              <select
                value={selectedEmpFilter}
                onChange={(e) => setSelectedEmpFilter(e.target.value)}
              >
                <option value="All">All Employees</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.employeeCode})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Requests Table */}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>LEAVE TYPE</th>
                <th>DATES & DURATION</th>
                <th>APPLIED ON</th>
                <th>REASON</th>
                {/* <th>NOTIFIED PERSON</th> */}
                <th>STATUS</th>
                <th>ADMIN REMARKS</th>
                <th style={{ textAlign: 'right' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={9} className="empty">
                    Loading employee leave requests...
                  </td>
                </tr>
              )}
              {!loading && filteredRequests.length === 0 && (
                <tr>
                  <td colSpan={9} className="empty">
                    No leave requests match the current filters.
                  </td>
                </tr>
              )}
              {!loading &&
                filteredRequests.map((req) => {
                  const statusClass = String(req.status).toLowerCase()
                  const isPending = statusClass === 'pending'
                  const emp = employees.find((e) => Number(e.id) === Number(req.employeeId))
                  const empName = req.employeeName || emp?.fullName || `Employee #${req.employeeId}`
                  const empCode = req.employeeCode || emp?.employeeCode || '—'
                  const dept = req.department || (emp ? resolveDepartment(emp) : '—')

                  return (
                    <tr key={req.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div className="employee-avatar-tiny">
                            {empName.slice(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <strong>{empName}</strong>
                            <div className="subtext">
                              {empCode} {dept !== '—' && `• ${dept}`}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <strong>{req.leaveType}</strong>
                        {req.isHalfDay && <span className="subtext">Half Day</span>}
                      </td>

                      <td>
                        <div>
                          <strong>
                            {formatDate(req.fromDate)}
                            {req.fromDate !== req.toDate && ` → ${formatDate(req.toDate)}`}
                          </strong>
                        </div>
                        <span className="subtext">
                          {req.daysCount} {req.daysCount === 1 ? 'day' : 'days'}
                        </span>
                      </td>

                      <td>
                        <span style={{ fontSize: '12.5px', color: '#475569' }}>
                          {formatDate(req.appliedOn)}
                        </span>
                      </td>

                      <td style={{ maxWidth: '200px', whiteSpace: 'normal' }}>
                        <span style={{ fontSize: '13px', lineHeight: 1.3 }}>
                          {req.reason || '—'}
                        </span>
                      </td>

                      {/* <td>
                        {req.notifyEmployeeName ? (
                          <div
                            style={{
                              fontSize: '11.5px',
                              color: '#0f766e',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              background: '#f0fdf4',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              border: '1px solid #bbf7d0',
                            }}
                          >
                            <span>🔔</span>
                            <strong>{req.notifyEmployeeName}</strong>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>
                        )}
                      </td> */}

                      <td>
                        <span className={`badge ${statusClass}`}>{req.status}</span>
                      </td>

                      <td style={{ maxWidth: '200px', whiteSpace: 'normal' }}>
                        {req.approverRemarks || req.rejectionReason ? (
                          <div
                            style={{
                              fontSize: '12px',
                              background: '#f8fafc',
                              border: '1px solid #e2e8f0',
                              borderRadius: '6px',
                              padding: '4px 8px',
                              color: '#334155',
                            }}
                          >
                            <strong>Remarks:</strong> {req.approverRemarks || req.rejectionReason}
                            {req.reviewedOn && (
                              <div style={{ fontSize: '10.5px', color: '#94a3b8', marginTop: '2px' }}>
                                On {formatDate(req.reviewedOn)}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '12px' }}>None</span>
                        )}
                      </td>

                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        {isPending ? (
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              type="button"
                              className="approve-action-btn"
                              title="Approve this leave request"
                              onClick={() => openActionModal(req, 'Approve')}
                            >
                              <CheckIcon size={14} />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              className="reject-action-btn"
                              title="Reject this leave request"
                              onClick={() => openActionModal(req, 'Reject')}
                            >
                              <CloseIcon size={14} />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="secondary"
                            style={{ fontSize: '11px', padding: '3px 8px' }}
                            onClick={() => openActionModal(req, 'Approve')}
                            title="Update remarks or review decision"
                          >
                            Edit Remarks
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Approve / Reject Action Modal */}
      {activeModalRequest && modalAction && (
        <div className="modal-backdrop" onClick={closeActionModal}>
          <div
            className="modal-content"
            style={{ maxWidth: '520px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 style={{ color: modalAction === 'Approve' ? '#047857' : '#b91c1c' }}>
                  {modalAction === 'Approve' ? '✓ Approve Leave Request' : '✕ Reject Leave Request'}
                </h3>
                <small style={{ color: '#64748b' }}>
                  Provide administrator remarks for the employee
                </small>
              </div>
              <button
                className="close-btn"
                onClick={closeActionModal}
                aria-label="Close"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            {/* Request Summary Card */}
            <div className="modal-request-summary">
              <div className="summary-row">
                <span className="summary-label">Employee:</span>
                <strong>
                  {activeModalRequest.employeeName} ({activeModalRequest.employeeCode || '—'})
                </strong>
              </div>
              <div className="summary-row">
                <span className="summary-label">Leave Type:</span>
                <strong>{activeModalRequest.leaveType}</strong>
              </div>
              <div className="summary-row">
                <span className="summary-label">Duration:</span>
                <span>
                  {formatDate(activeModalRequest.fromDate)}
                  {activeModalRequest.fromDate !== activeModalRequest.toDate &&
                    ` → ${formatDate(activeModalRequest.toDate)}`}{' '}
                  (<strong>{activeModalRequest.daysCount} day(s)</strong>)
                </span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Employee Reason:</span>
                <span style={{ fontStyle: 'italic', color: '#334155' }}>
                  "{activeModalRequest.reason}"
                </span>
              </div>
              {activeModalRequest.notifyEmployeeName && (
                <div className="summary-row">
                  <span className="summary-label">Notified:</span>
                  <span style={{ color: '#0f766e', fontWeight: 600 }}>
                    🔔 {activeModalRequest.notifyEmployeeName}
                  </span>
                </div>
              )}
            </div>

            <form onSubmit={handleConfirmAction} style={{ marginTop: '16px' }}>
              <div className="form-group-modal">
                <label>
                  {modalAction === 'Approve'
                    ? 'Administrator Remarks / Notes (Optional)'
                    : 'Rejection Reason / Remarks (Required) *'}
                </label>
                <textarea
                  rows={3}
                  required={modalAction === 'Reject'}
                  placeholder={
                    modalAction === 'Approve'
                      ? 'e.g., Approved. Please coordinate shift handover with your team.'
                      : 'e.g., Unable to approve due to critical project release. Please reschedule.'
                  }
                  value={actionRemarks}
                  onChange={(e) => setActionRemarks(e.target.value)}
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={closeActionModal}
                  disabled={actionSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={modalAction === 'Approve' ? 'primary approve-confirm-btn' : 'reject-confirm-btn'}
                  disabled={actionSubmitting}
                >
                  {actionSubmitting
                    ? 'Processing...'
                    : modalAction === 'Approve'
                    ? 'Confirm Approval'
                    : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
