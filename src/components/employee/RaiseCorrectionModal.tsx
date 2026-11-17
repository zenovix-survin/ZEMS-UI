import { useState } from 'react'
import type { Attendance, User } from '../../types/index.ts'
import { api, formatDate, statusText } from '../../services/api.ts'
import { CloseIcon, AlertCircleIcon, CheckCircleIcon } from '../common/Icons.tsx'

interface RaiseCorrectionModalProps {
  attendance: Attendance
  user: User
  onClose: () => void
  onSuccess: (message: string) => void
}

export function RaiseCorrectionModal({
  attendance,
  user,
  onClose,
  onSuccess,
}: RaiseCorrectionModalProps) {
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const targetDate = (attendance.date || '').split('T')[0]
  const statusLabel = statusText(attendance.status)
  const badgeClass = statusLabel.toLowerCase().replaceAll(' ', '-')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!reason.trim()) {
      setError('Please provide a valid explanation/reason for this punch correction.')
      return
    }

    setSubmitting(true)
    setError('')

    try {
      await api.raiseCorrectionRequest(targetDate, reason, user.id)
      onSuccess(`Punch correction request for ${formatDate(targetDate)} submitted successfully.`)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit correction request.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '520px' }}>
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 600 }}>Raise Punch Correction Request</h3>
            <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#64748b' }}>
              Request administrative review and rectification for biometric attendance discrepancy.
            </p>
          </div>
          <button type="button" className="close-btn" onClick={onClose}>
            <CloseIcon size={16} />
          </button>
        </div>

        {error && (
          <div className="alert error" style={{ margin: '16px 0 0' }}>
            <AlertCircleIcon size={16} />
            <span>{error}</span>
          </div>
        )}

        {/* Date & Record Details Card */}
        <div
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '8px',
            padding: '14px 16px',
            margin: '16px 0',
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '10px',
            fontSize: '13px',
          }}
        >
          <div>
            <span style={{ color: '#64748b', fontSize: '11px', textTransform: 'uppercase', display: 'block' }}>
              Attendance Date
            </span>
            <strong style={{ color: '#0f172a' }}>{formatDate(targetDate)}</strong>
            <span style={{ display: 'block', fontSize: '11px', color: '#64748b' }}>
              {new Date(targetDate).toLocaleDateString('en-US', { weekday: 'long' })}
            </span>
          </div>

          <div>
            <span style={{ color: '#64748b', fontSize: '11px', textTransform: 'uppercase', display: 'block' }}>
              Current Status
            </span>
            <span className={`badge ${badgeClass}`} style={{ marginTop: '2px', display: 'inline-block' }}>
              {statusLabel}
            </span>
          </div>

          <div>
            <span style={{ color: '#64748b', fontSize: '11px', textTransform: 'uppercase', display: 'block' }}>
              Employee Name
            </span>
            <strong>{user.fullName}</strong> ({user.employeeCode})
          </div>

          <div>
            <span style={{ color: '#64748b', fontSize: '11px', textTransform: 'uppercase', display: 'block' }}>
              Worked Time
            </span>
            <strong>{Math.floor((attendance.workedMinutes || 0) / 60)}h {(attendance.workedMinutes || 0) % 60}m</strong>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '16px' }}>
            <label
              htmlFor="correction-reason"
              style={{
                display: 'block',
                fontSize: '13px',
                fontWeight: 600,
                color: '#334155',
                marginBottom: '6px',
              }}
            >
              Reason for Punch Correction <span style={{ color: '#ef4444' }}>*</span>
            </label>
            <textarea
              id="correction-reason"
              rows={4}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Please explain in detail why a punch was missed or discrepancy occurred (e.g., Biometric sensor failure at exit, Client site visit during shift hours, forgot to scan out)..."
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
            <span style={{ fontSize: '11px', color: '#64748b', display: 'block', marginTop: '4px' }}>
              The request will go for admin review.
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '10px',
              paddingTop: '12px',
              borderTop: '1px solid #e2e8f0',
            }}
          >
            <button
              type="button"
              className="secondary"
              onClick={onClose}
              disabled={submitting}
              style={{ padding: '8px 16px' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="primary"
              disabled={submitting || !reason.trim()}
              style={{
                padding: '8px 18px',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              {submitting ? (
                <>Submitting...</>
              ) : (
                <>
                  <CheckCircleIcon size={16} />
                  <span>Submit Request</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
