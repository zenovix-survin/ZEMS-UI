import { useState, useEffect, useCallback, useMemo } from 'react'
import type {
  AdminTypingOverviewDto,
  AdminTypingEmployeeSummaryDto,
  TypingAttemptDto,
} from '../../types/index.ts'
import { api } from '../../services/api.ts'
import {
  KeyboardIcon,
  TrophyIcon,
  SearchIcon,
  RefreshIcon,
  CloseIcon,
  CheckCircleIcon,
  AlertCircleIcon,
} from '../common/Icons.tsx'

export function AdminTypingOverview() {
  const [data, setData] = useState<AdminTypingOverviewDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modeFilter, setModeFilter] = useState<string>('all')
  const [seeding, setSeeding] = useState(false)
  const [seedMessage, setSeedMessage] = useState<string | null>(null)

  // Employee attempt inspection modal
  const [selectedEmp, setSelectedEmp] = useState<AdminTypingEmployeeSummaryDto | null>(null)
  const [empAttempts, setEmpAttempts] = useState<TypingAttemptDto[]>([])
  const [attemptsLoading, setAttemptsLoading] = useState(false)

  const loadDashboard = useCallback(async () => {
    setLoading(true)
    try {
      const res = await api.getAdminTypingDashboard()
      setData(res)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const handleSeedPassages = async () => {
    setSeeding(true)
    setSeedMessage(null)
    try {
      const res = await api.seedTypingPassages()
      setSeedMessage(res.message || 'Passages seeded successfully!')
      void loadDashboard()
    } catch (e) {
      setSeedMessage(e instanceof Error ? e.message : 'Failed to seed passages')
    } finally {
      setSeeding(false)
    }
  }

  const handleViewEmployeeAttempts = async (emp: AdminTypingEmployeeSummaryDto) => {
    setSelectedEmp(emp)
    setAttemptsLoading(true)
    try {
      const attempts = await api.getAdminEmployeeAttempts(emp.employeeId)
      setEmpAttempts(Array.isArray(attempts) ? attempts : [])
    } catch {
      setEmpAttempts([])
    } finally {
      setAttemptsLoading(false)
    }
  }

  const filteredLeaderboard = useMemo(() => {
    if (!data?.leaderboard) return []
    return data.leaderboard.filter((item) => {
      const matchSearch =
        !search ||
        item.employeeName.toLowerCase().includes(search.toLowerCase()) ||
        item.employeeCode.toLowerCase().includes(search.toLowerCase()) ||
        (item.department && item.department.toLowerCase().includes(search.toLowerCase()))

      const matchMode =
        modeFilter === 'all' ||
        (modeFilter === 'Final' && item.finalCompleted) ||
        item.currentUnlockedMode === modeFilter

      return matchSearch && matchMode
    })
  }, [data, search, modeFilter])

  return (
    <div className="admin-typing-dashboard">
      {/* Seed Alert Message */}
      {seedMessage && (
        <div className="toast-banner success">
          <div className="toast-content">
            <CheckCircleIcon size={18} />
            <span>{seedMessage}</span>
          </div>
          <button type="button" className="toast-close" onClick={() => setSeedMessage(null)}>
            ✕
          </button>
        </div>
      )}

      {/* Top Banner */}
      <div className="typing-header-card">
        <div className="typing-header-left">
          <div className="typing-badge-icon">
            <TrophyIcon size={24} />
          </div>
          <div>
            <h2>Typing Speed Test Administration &amp; Leaderboard</h2>
            <p>Monitor employee typing speeds, unlocked levels, and final certification status.</p>
          </div>
        </div>

        <div className="admin-typing-top-actions">
          <button
            type="button"
            className="secondary"
            onClick={handleSeedPassages}
            disabled={seeding}
            title="Populates 15 passages per mode into SQL Server database"
          >
            <KeyboardIcon size={14} />
            <span>{seeding ? 'Seeding...' : 'Seed 60 Passages (15/Mode)'}</span>
          </button>
          <button
            type="button"
            className="secondary"
            onClick={loadDashboard}
            disabled={loading}
          >
            <RefreshIcon size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Overview Stat Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Total Participants</span>
          <strong className="stat-value">{data?.totalParticipants ?? data?.leaderboard?.length ?? 0}</strong>
          <small className="stat-trend positive">Employees enrolled</small>
        </div>
        <div className="stat-card">
          <span className="stat-label">Certified Typists (Final Passed)</span>
          <strong className="stat-value text-green">
            {data?.finalPassedCount ?? (data?.leaderboard?.filter((e) => e.finalCompleted).length || 0)}
          </strong>
          <small className="stat-trend positive">Master Typists</small>
        </div>
        <div className="stat-card">
          <span className="stat-label">Highest Speed Record</span>
          <strong className="stat-value text-blue">
            {data?.leaderboard && data.leaderboard.length > 0
              ? Math.max(...data.leaderboard.map((e) => e.topWpm || 0))
              : 0}{' '}
            <small style={{ fontSize: '14px', fontWeight: 'normal' }}>WPM</small>
          </strong>
          <small className="stat-trend">Top speed across organization</small>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="passages-control-bar" style={{ marginTop: '20px' }}>
        <div className="search-box">
          <SearchIcon size={16} />
          <input
            type="text"
            placeholder="Search employee by name, code or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button type="button" className="clear-btn" onClick={() => setSearch('')}>
              ✕
            </button>
          )}
        </div>

        <select
          className="filter-select"
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
        >
          <option value="all">All Difficulty Ranks</option>
          <option value="Easy">Easy Mode</option>
          <option value="Medium">Medium Mode</option>
          <option value="Hard">Hard Mode</option>
          <option value="Final">Final Certified</option>
        </select>
      </div>

      {/* Leaderboard Table */}
      {loading ? (
        <div className="loading-state">
          <div className="spinner" />
          <p>Loading typing dashboard...</p>
        </div>
      ) : filteredLeaderboard.length === 0 ? (
        <div className="empty-state-card">
          <AlertCircleIcon size={32} />
          <h4>No employee typing records found</h4>
          <p>Employees will appear here as they take typing speed tests.</p>
        </div>
      ) : (
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Employee</th>
                <th>Department</th>
                <th>Unlocked Level</th>
                <th>Top Speed</th>
                <th>Best Accuracy</th>
                <th>Attempts</th>
                <th>Final Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeaderboard.map((emp, index) => {
                return (
                  <tr key={emp.employeeId}>
                    <td>
                      {index === 0 ? (
                        <span className="trophy-badge gold">🥇 1st</span>
                      ) : index === 1 ? (
                        <span className="trophy-badge silver">🥈 2nd</span>
                      ) : index === 2 ? (
                        <span className="trophy-badge bronze">🥉 3rd</span>
                      ) : (
                        `#${index + 1}`
                      )}
                    </td>
                    <td>
                      <strong>{emp.employeeName}</strong>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>{emp.employeeCode}</div>
                    </td>
                    <td>{emp.department || 'General'}</td>
                    <td>
                      <span className={`mode-pill ${emp.currentUnlockedMode?.toLowerCase()}`}>
                        {emp.currentUnlockedMode}
                      </span>
                    </td>
                    <td>
                      <strong className={emp.topWpm >= 45 ? 'text-green' : ''}>{emp.topWpm} WPM</strong>
                    </td>
                    <td>
                      <span className={emp.bestAccuracy >= 97 ? 'text-green' : ''}>
                        {emp.bestAccuracy}%
                      </span>
                    </td>
                    <td>{emp.totalAttempts}</td>
                    <td>
                      {emp.finalCompleted ? (
                        <span className="status-badge passed">Certified Master 🏆</span>
                      ) : (
                        <span className="status-badge pending">In Progress</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="secondary"
                        style={{ padding: '4px 10px', fontSize: '12px' }}
                        onClick={() => handleViewEmployeeAttempts(emp)}
                      >
                        View Logs
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Employee Attempts Modal */}
      {selectedEmp && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '750px' }}>
            <div className="modal-header">
              <div>
                <h3>Typing Attempts Log: {selectedEmp.employeeName}</h3>
                <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>
                  {selectedEmp.employeeCode} • {selectedEmp.department || 'General'} • Rank: {selectedEmp.currentUnlockedMode}
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedEmp(null)}
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
              {attemptsLoading ? (
                <div className="loading-state">
                  <div className="spinner" />
                  <p>Loading attempt logs...</p>
                </div>
              ) : empAttempts.length === 0 ? (
                <p style={{ textAlign: 'center', padding: '24px', color: '#64748b' }}>
                  No historical attempts found for this employee.
                </p>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Mode</th>
                      <th>Speed</th>
                      <th>Accuracy</th>
                      <th>Errors</th>
                      <th>Duration</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {empAttempts.map((att) => (
                      <tr key={att.id}>
                        <td>
                          {att.createdAtUtc
                            ? new Date(att.createdAtUtc).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              })
                            : 'Recent'}
                        </td>
                        <td>
                          <span className={`mode-pill ${String(att.mode ?? '').toLowerCase()}`}>{att.mode}</span>
                        </td>
                        <td>
                          <strong>{att.wpm} WPM</strong>
                        </td>
                        <td>{att.accuracy}%</td>
                        <td>{att.errorCount}</td>
                        <td>{att.timeTakenSeconds}s</td>
                        <td>
                          {att.passed ? (
                            <span className="status-badge passed">PASS ✓</span>
                          ) : (
                            <span className="status-badge pending">FAIL</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="secondary"
                onClick={() => setSelectedEmp(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
