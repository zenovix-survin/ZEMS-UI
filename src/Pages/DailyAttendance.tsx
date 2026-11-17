import { useState } from 'react'
import type { Attendance } from '../types/index.ts'
import {
  today,
  formatDate,
  formatTimeOnly,
  formatMinutes,
  statusText,
} from '../services/api.ts'
import { PunchLogsModal } from '../components/common/PunchLogsModal.tsx'
import { EyeIcon } from '../components/common/Icons.tsx'

interface DailyAttendancePageProps {
  attendance: Attendance[]
  loading: boolean
  totalCount: number
  from: string
  to: string
  currentPage: number
  totalPages: number
  setFrom: (date: string) => void
  setTo: (date: string) => void
  setCurrentPage: (page: number) => void
  onRefresh: () => Promise<void>
}

export function DailyAttendancePage({
  attendance,
  loading,
  totalCount,
  from,
  to,
  currentPage,
  totalPages,
  setFrom,
  setTo,
  setCurrentPage,
  onRefresh,
}: DailyAttendancePageProps) {
  const [selectedLogAttendance, setSelectedLogAttendance] = useState<Attendance | null>(null)

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Daily Attendance Records</h2>
          <p>{totalCount} matching records for selected range</p>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() => void onRefresh()}
          disabled={loading}
        >
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </div>

      <div className="filters">
        <label>
          From Date
          <input
            type="date"
            max={today()}
            value={from}
            onChange={(e) => {
              setFrom(e.target.value)
              setCurrentPage(1)
            }}
          />
        </label>
        <label>
          To Date
          <input
            type="date"
            max={today()}
            value={to}
            onChange={(e) => {
              setTo(e.target.value)
              setCurrentPage(1)
            }}
          />
        </label>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>EMPLOYEE</th>
              <th>DATE</th>
              <th>DEPARTMENT</th>
              <th>IN TIME</th>
              <th>TOTAL BREAK</th>
              <th>TOTAL PRESENT TIME</th>
              <th>STATUS</th>
              <th>LATE</th>
              <th>VIEW LOGS</th>
            </tr>
          </thead>
          <tbody>
            {attendance.map((a) => {
              const statusLabel = statusText(a.status)
              const badgeClass = statusLabel.toLowerCase().replaceAll(' ', '-')

              return (
                <tr key={a.id}>
                  <td>
                    <strong>{a.employeeName || 'Staff Member'}</strong>
                    <span className="subtext">{a.employeeCode}</span>
                  </td>
                  <td>
                    <strong>{formatDate(a.date)}</strong>
                  </td>
                  <td>
                    <span style={{ fontWeight: 500, color: '#0369a1' }}>
                      {a.department || '—'}
                    </span>
                  </td>
                  <td>{formatTimeOnly(a.firstIn)}</td>
                  <td>{formatMinutes(a.breakMinutes)}</td>
                  <td>
                    <strong>{formatMinutes(a.workedMinutes)}</strong>
                  </td>
                  <td>
                    <span className={`badge ${badgeClass}`}>{statusLabel}</span>
                  </td>
                  <td>
                    {a.isLate ? (
                      <span className="late-badge">{a.lateMinutes} min</span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="secondary"
                      style={{
                        padding: '4px 10px',
                        fontSize: '12px',
                        borderRadius: '6px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                      onClick={() => setSelectedLogAttendance(a)}
                    >
                      <EyeIcon size={14} /> View logs
                    </button>
                  </td>
                </tr>
              )
            })}
            {attendance.length === 0 && (
              <tr>
                <td colSpan={9} className="empty">
                  {loading ? 'Loading attendance records...' : 'No attendance records found for this period.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '12px 16px',
            borderTop: '1px solid #e2e8f0',
          }}
        >
          <span style={{ fontSize: '13px', color: '#64748b' }}>
            Page {currentPage} of {totalPages} ({totalCount} total records)
          </span>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="secondary"
              disabled={currentPage <= 1 || loading}
              onClick={() => setCurrentPage(currentPage - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="secondary"
              disabled={currentPage >= totalPages || loading}
              onClick={() => setCurrentPage(currentPage + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}

      {selectedLogAttendance && (
        <PunchLogsModal
          attendance={selectedLogAttendance}
          onClose={() => setSelectedLogAttendance(null)}
        />
      )}
    </section>
  )
}
