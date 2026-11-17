import { useState, useEffect, useCallback, useMemo } from 'react'
import type {
  Employee,
  AdminTypingOverviewDto,
  AdminTypingEmployeeSummaryDto,
  TypingAttemptDto,
} from '../../types/index.ts'
import { api, formatDateTime, formatDurationSeconds, mapTypingMode } from '../../services/api.ts'
import {
  KeyboardIcon,
  RefreshIcon,
  CloseIcon,
  KeyIcon,
  SearchIcon,
} from '../common/Icons.tsx'

interface AdminTypingLogsProps {
  employees: Employee[]
}

export function AdminTypingLogs({ employees }: AdminTypingLogsProps) {
  const [data, setData] = useState<AdminTypingOverviewDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [modeFilter, setModeFilter] = useState<string>('all')
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('')

  // Specific employee attempt logs (for selected employee or modal)
  const [selectedEmp, setSelectedEmp] = useState<AdminTypingEmployeeSummaryDto | null>(null)
  const [empAttempts, setEmpAttempts] = useState<TypingAttemptDto[]>([])
  const [attemptsLoading, setAttemptsLoading] = useState(false)

  // Password generation modal state
  const [passwordModal, setPasswordModal] = useState<{
    employeeId: number
    employeeName: string
    employeeCode: string
    password: string
  } | null>(null)
  const [copied, setCopied] = useState(false)
  const [generatingId, setGeneratingId] = useState<number | null>(null)
  const [passwordsMap, setPasswordsMap] = useState<Record<number, { password: string; generatedAt: string }>>({})

  // Load existing passwords from storage
  const refreshPasswordsMap = useCallback(() => {
    try {
      const stored = localStorage.getItem('zenovix_final_test_passwords')
      if (stored) {
        setPasswordsMap(JSON.parse(stored))
      }
    } catch {
      // ignore
    }
  }, [])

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
    refreshPasswordsMap()
  }, [loadDashboard, refreshPasswordsMap])

  // Load attempt logs for a specific employee
  const loadEmployeeLogs = useCallback(async (employeeId: number) => {
    setAttemptsLoading(true)
    try {
      const attempts = await api.getAdminEmployeeAttempts(employeeId)
      setEmpAttempts(Array.isArray(attempts) ? attempts : [])
    } catch {
      setEmpAttempts([])
    } finally {
      setAttemptsLoading(false)
    }
  }, [])

  // When dropdown selection changes
  useEffect(() => {
    if (selectedEmployeeId) {
      void loadEmployeeLogs(Number(selectedEmployeeId))
    } else {
      setEmpAttempts([])
    }
  }, [selectedEmployeeId, loadEmployeeLogs])

  // Generate password for employee final test
  const handleGeneratePassword = async (emp: AdminTypingEmployeeSummaryDto) => {
    setGeneratingId(emp.employeeId)
    try {
      const pwd = await api.generateFinalTestPassword(emp.employeeId, emp.employeeCode)
      refreshPasswordsMap()
      setPasswordModal({
        employeeId: emp.employeeId,
        employeeName: emp.employeeName,
        employeeCode: emp.employeeCode,
        password: pwd,
      })
      setCopied(false)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Could not generate final test password')
    } finally {
      setGeneratingId(null)
    }
  }

  // Copy password to clipboard
  const handleCopyPassword = (pwd: string) => {
    void navigator.clipboard.writeText(pwd)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  // View details modal
  const handleOpenDetails = (emp: AdminTypingEmployeeSummaryDto) => {
    setSelectedEmp(emp)
    void loadEmployeeLogs(emp.employeeId)
  }

  // Merge directory employees with typing stats
  const combinedList = useMemo(() => {
    const leaderboard = data?.leaderboard || []
    const map = new Map<number | string, AdminTypingEmployeeSummaryDto>()
    const codeMap = new Map<string, AdminTypingEmployeeSummaryDto>()

    leaderboard.forEach((item) => {
      map.set(item.employeeId, item)
      map.set(Number(item.employeeId), item)
      if (item.employeeCode) {
        codeMap.set(item.employeeCode.toLowerCase().trim(), item)
      }
    })

    // Start with all verified leaderboard employees
    const result: AdminTypingEmployeeSummaryDto[] = [...leaderboard]
    const includedIds = new Set(leaderboard.map((item) => Number(item.employeeId)))
    const includedCodes = new Set(leaderboard.map((item) => item.employeeCode.toLowerCase().trim()))

    // Ensure all registered directory employees exist in list
    employees.forEach((e) => {
      const eId = Number(e.id)
      const eCode = (e.employeeCode || '').toLowerCase().trim()
      if (!includedIds.has(eId) && (!eCode || !includedCodes.has(eCode))) {
        result.push({
          employeeId: eId,
          employeeCode: e.employeeCode,
          employeeName: e.fullName,
          department: e.department || 'General',
          currentUnlockedMode: 'Easy',
          topWpm: 0,
          bestAccuracy: 0,
          totalAttempts: 0,
          finalCompleted: false,
        })
      }
    })

    return result
  }, [data, employees])

  const filteredList = useMemo(() => {
    return combinedList.filter((item) => {
      const matchSearch =
        !search ||
        item.employeeName.toLowerCase().includes(search.toLowerCase()) ||
        item.employeeCode.toLowerCase().includes(search.toLowerCase()) ||
        (item.department && item.department.toLowerCase().includes(search.toLowerCase()))

      const itemMode = mapTypingMode(item.currentUnlockedMode)
      const matchMode =
        modeFilter === 'all' ||
        (modeFilter === 'Final' && (item.finalCompleted || itemMode === 'Final')) ||
        itemMode === modeFilter

      return matchSearch && matchMode
    })
  }, [combinedList, search, modeFilter])

  return (
    <div className="admin-typing-logs-container">
      {/* Panel Heading */}
      <section className="panel">
        <div className="panel-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2>Employee Typing Logs &amp; Status</h2>
            <p>
              View real-time employee typing status, inspect attempt logs, and generate final test authorization passwords.
            </p>
          </div>
          <button
            type="button"
            className="secondary"
            onClick={loadDashboard}
            disabled={loading}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <RefreshIcon size={14} />
            <span>Refresh Status</span>
          </button>
        </div>

        {/* Quick Filter Bar */}
        <div className="filters" style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: '20px' }}>
          {/* <label style={{ flex: 1, minWidth: '220px' }}>
            Select Employee to View Logs
            <select
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
            >
              <option value="">All employees overview...</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.employeeCode} — {e.fullName} ({e.department || 'General'})
                </option>
              ))}
            </select>
          </label> */}

          <label style={{ minWidth: '200px' }}>
            Filter by Rank Mode
            <select
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
            >
              <option value="all">All Difficulty Ranks</option>
              <option value="Easy">Easy Mode</option>
              <option value="Medium">Medium Mode</option>
              <option value="Hard">Hard Mode</option>
              <option value="Final">Final Due / Certified</option>
            </select>
          </label>

          <div className="search-box" style={{ width: '280px' }}>
            <SearchIcon size={16} />
            <input
              type="text"
              placeholder="Search employee..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button type="button" className="clear-btn" onClick={() => setSearch('')}>
                ✕
              </button>
            )}
          </div>
        </div>

        {/* If an employee is selected from dropdown, show their attempt logs directly (like PunchLogsPage) */}
        {selectedEmployeeId && (
          <div className="selected-employee-logs-card" style={{ marginBottom: '24px', background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div>
                <strong style={{ fontSize: '15px' }}>
                  Typing Attempt Logs: {employees.find((e) => String(e.id) === selectedEmployeeId)?.fullName} ({employees.find((e) => String(e.id) === selectedEmployeeId)?.employeeCode})
                </strong>
                <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>
                  Raw speed &amp; accuracy attempts evaluated by server session
                </p>
              </div>
              <button
                type="button"
                className="secondary"
                style={{ fontSize: '12px', padding: '4px 10px' }}
                onClick={() => setSelectedEmployeeId('')}
              >
                Close Logs View
              </button>
            </div>

            {attemptsLoading ? (
              <div className="loading-state">
                <div className="spinner" />
                <p>Loading employee attempts...</p>
              </div>
            ) : empAttempts.length === 0 ? (
              <p style={{ textAlign: 'center', padding: '20px', color: '#64748b' }}>
                No typing attempts recorded for this employee yet.
              </p>
            ) : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>DATE &amp; TIME</th>
                      <th>MODE</th>
                      <th>PASSAGE TITLE</th>
                      <th>NET SPEED</th>
                      <th>ACCURACY</th>
                      <th>ERRORS</th>
                      <th>DURATION</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {empAttempts.map((att) => {
                      const modeStr = mapTypingMode(att.mode)
                      const isPassing = att.passed
                      const dateStr = formatDateTime(att.completedAtUtc || att.createdAtUtc || att.date)

                      return (
                        <tr key={att.id}>
                          <td><strong>{dateStr}</strong></td>
                          <td>
                            <span className={`mode-pill ${modeStr.toLowerCase()}`}>{modeStr}</span>
                          </td>
                          <td>{att.passageTitle || `Passage #${att.passageId || '-'}`}</td>
                          <td>
                            <strong className={att.wpm >= 45 ? 'text-green' : 'text-slate'}>
                              {att.wpm} WPM
                            </strong>
                          </td>
                          <td>
                            <span className={att.accuracy >= 97 ? 'text-green' : 'text-amber'}>
                              {att.accuracy}%
                            </span>
                          </td>
                          <td className="text-red">{att.errorCount}</td>
                          <td>{formatDurationSeconds(att.timeTakenSeconds)}</td>
                          <td>
                            {isPassing ? (
                              <span className="status-badge passed">PASSED ✓</span>
                            ) : (
                              <span className="status-badge pending">TRY AGAIN</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* List of All Employees with Status & Actions on the Same Row */}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>DEPARTMENT</th>
                <th>UNLOCKED RANK</th>
                <th>TOP SPEED</th>
                <th>BEST ACCURACY</th>
                <th>TOTAL TESTS</th>
                <th>FINAL TEST STATUS</th>
                <th style={{ textAlign: 'center', minWidth: '260px' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="empty">
                    <div className="spinner" style={{ margin: '10px auto' }} />
                    Loading employees typing status...
                  </td>
                </tr>
              ) : filteredList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="empty">
                    No employees found matching filter criteria.
                  </td>
                </tr>
              ) : (
                filteredList.map((emp) => {
                  const hasFinalPassword = passwordsMap[emp.employeeId]
                  const modeStr = mapTypingMode(emp.currentUnlockedMode)
                  const isFinalDue =
                    modeStr === 'Final' && !emp.finalCompleted

                  return (
                    <tr key={emp.employeeId}>
                      <td>
                        <strong style={{ color: '#0f172a', fontSize: '14px' }}>{emp.employeeName}</strong>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>
                          Code: <strong>{emp.employeeCode}</strong>
                        </div>
                      </td>
                      <td>
                        <span style={{ fontWeight: 500, color: '#334155' }}>
                          {emp.department || 'General'}
                        </span>
                      </td>
                      <td>
                        <span className={`mode-pill ${modeStr.toLowerCase()}`}>
                          {modeStr}
                        </span>
                      </td>
                      <td>
                        <strong className={emp.topWpm >= 45 ? 'text-green' : ''}>
                          {emp.topWpm > 0 ? `${emp.topWpm} WPM` : '—'}
                        </strong>
                      </td>
                      <td>
                        <span className={emp.bestAccuracy >= 97 ? 'text-green' : ''}>
                          {emp.bestAccuracy > 0 ? `${emp.bestAccuracy}%` : '—'}
                        </span>
                      </td>
                      <td>
                        <strong style={{ color: '#0f172a' }}>{emp.totalAttempts}</strong>
                      </td>
                      <td>
                        {emp.finalCompleted ? (
                          <span className="status-badge passed"> Final Completed</span>
                        ) : hasFinalPassword ? (
                          <span className="status-badge" style={{ background: '#ede9fe', color: '#6b21a8', border: '1px solid #d8b4fe' }} title={`Active password: ${hasFinalPassword.password}`}>
                             Key: <strong>{hasFinalPassword.password}</strong>
                          </span>
                        ) : isFinalDue ? (
                          <span className="status-badge" style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' }}>
                            ⚠️ Final Test Due
                          </span>
                        ) : (
                          <span className="status-badge pending">In Progress</span>
                        )}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                          {/* Button 1: View Details (like punch logs) */}
                          <button
                            type="button"
                            className="secondary"
                            style={{ padding: '6px 12px', fontSize: '12px', whiteSpace: 'nowrap' }}
                            onClick={() => handleOpenDetails(emp)}
                            title="View detailed attempt logs for this employee"
                          >
                            <KeyboardIcon size={14} />
                            <span>View Details</span>
                          </button>

                          {/* Button 2: Generate Password for Kickstarting Final Test (on same row) */}
                          <button
                            type="button"
                            className="primary"
                            style={{
                              padding: '6px 12px',
                              fontSize: '12px',
                              whiteSpace: 'nowrap',
                              backgroundColor: hasFinalPassword ? '#059669' : '#2563eb',
                            }}
                            disabled={generatingId === emp.employeeId}
                            onClick={() => handleGeneratePassword(emp)}
                            title="Generate one-time system password to unlock employee's Final Typing Test"
                          >
                            <KeyIcon size={14} />
                            <span>
                              {generatingId === emp.employeeId
                                ? 'Generating...'
                                : hasFinalPassword
                                ? 'Regen Password'
                                : 'Generate Password'}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Password Generated Confirmation Modal */}
      {passwordModal && (
        <div
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(6px)',
            zIndex: 100000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={() => setPasswordModal(null)}
        >
          <div
            className="modal-card"
            style={{
              backgroundColor: '#ffffff',
              color: '#0f172a',
              borderRadius: '16px',
              border: '1px solid #cbd5e1',
              boxShadow: '0 25px 60px -10px rgba(0, 0, 0, 0.45)',
              maxWidth: '480px',
              width: '100%',
              padding: '28px',
              textAlign: 'center',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                backgroundColor: '#eff6ff',
                color: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
              }}
            >
              <KeyIcon size={26} />
            </div>

            <h3 style={{ margin: '0 0 6px', fontSize: '20px', fontWeight: 700, color: '#0f172a' }}>
              Final Test Password Generated
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: '13px', color: '#475569' }}>
              One-time authorization password for <strong>{passwordModal.employeeName}</strong> ({passwordModal.employeeCode})
            </p>

            <div
              style={{
                background: '#f8fafc',
                border: '2px dashed #93c5fd',
                borderRadius: '12px',
                padding: '18px',
                margin: '0 0 20px',
              }}
            >
              <span
                style={{
                  display: 'block',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#64748b',
                  textTransform: 'uppercase',
                  letterSpacing: '0.8px',
                  marginBottom: '6px',
                }}
              >
                Access Password (Valid 24 Hours)
              </span>
              <strong
                style={{
                  fontSize: '28px',
                  letterSpacing: '4px',
                  color: '#1d4ed8',
                  fontFamily: 'monospace',
                  display: 'block',
                }}
              >
                {passwordModal.password}
              </strong>
            </div>

            <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 20px' }}>
              Share this password with the employee. Once entered, their Final Typing Test session will be unlocked.
            </p>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                type="button"
                className="secondary"
                style={{ padding: '8px 18px' }}
                onClick={() => setPasswordModal(null)}
              >
                Close
              </button>
              <button
                type="button"
                className="primary"
                style={{ padding: '8px 20px', backgroundColor: copied ? '#059669' : '#2563eb' }}
                onClick={() => handleCopyPassword(passwordModal.password)}
              >
                <span>{copied ? '✓ Copied to Clipboard' : 'Copy Password'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Employee Attempts Inspection Modal with Solid Opaque Background */}
      {selectedEmp && (
        <div
          className="modal-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(6px)',
            zIndex: 100000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={() => setSelectedEmp(null)}
        >
          <div
            className="modal-card"
            style={{
              backgroundColor: '#ffffff',
              color: '#0f172a',
              borderRadius: '16px',
              border: '1px solid #cbd5e1',
              boxShadow: '0 25px 60px -10px rgba(0, 0, 0, 0.45)',
              maxWidth: '860px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="modal-header"
              style={{
                backgroundColor: '#f8fafc',
                borderBottom: '1px solid #e2e8f0',
                padding: '18px 24px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>
                  Typing Attempt Logs: {selectedEmp.employeeName}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#475569' }}>
                  Code: <strong>{selectedEmp.employeeCode}</strong> • Dept: <strong>{selectedEmp.department || 'General'}</strong> • Unlocked Rank:{' '}
                  <span className={`mode-pill ${mapTypingMode(selectedEmp.currentUnlockedMode).toLowerCase()}`}>
                    {mapTypingMode(selectedEmp.currentUnlockedMode)}
                  </span>{' '}
                  {selectedEmp.finalCompleted && <span style={{ marginLeft: '6px', color: '#059669', fontWeight: 600 }}>• Final Completed</span>}
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                style={{
                  background: '#f1f5f9',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '6px',
                  cursor: 'pointer',
                  color: '#475569',
                }}
                onClick={() => setSelectedEmp(null)}
                aria-label="Close modal"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ maxHeight: '62vh', overflowY: 'auto', padding: '24px', backgroundColor: '#ffffff' }}>
              {attemptsLoading ? (
                <div className="loading-state" style={{ padding: '30px 0', textAlign: 'center' }}>
                  <div className="spinner" style={{ margin: '0 auto 12px' }} />
                  <p style={{ color: '#64748b' }}>Loading historical attempt logs...</p>
                </div>
              ) : empAttempts.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '36px 20px', color: '#64748b' }}>
                  <p style={{ fontSize: '15px', fontWeight: 500, margin: '0 0 6px', color: '#334155' }}>
                    No historical attempts recorded for this employee yet.
                  </p>
                  <p style={{ fontSize: '13px', margin: 0 }}>
                    When this employee completes speed tests in any mode, attempts will be logged here.
                  </p>
                </div>
              ) : (
                <div className="table-wrap">
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                        <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: '11px' }}>DATE &amp; TIME</th>
                        <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: '11px' }}>MODE</th>
                        <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: '11px' }}>PASSAGE</th>
                        <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: '11px' }}>SPEED</th>
                        <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: '11px' }}>ACCURACY</th>
                        <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: '11px' }}>ERRORS</th>
                        <th style={{ padding: '10px 12px', textAlign: 'left', fontSize: '11px' }}>DURATION</th>
                        <th style={{ padding: '10px 12px', textAlign: 'center', fontSize: '11px' }}>STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {empAttempts.map((att) => {
                        const modeStr = mapTypingMode(att.mode)
                        const dateStr = formatDateTime(att.completedAtUtc || att.createdAtUtc || att.date)

                        return (
                          <tr key={att.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '10px 12px' }}>
                              <strong style={{ color: '#0f172a' }}>{dateStr}</strong>
                            </td>
                            <td style={{ padding: '10px 12px' }}>
                              <span className={`mode-pill ${modeStr.toLowerCase()}`}>{modeStr}</span>
                            </td>
                            <td style={{ padding: '10px 12px', color: '#334155' }}>
                              {att.passageTitle || `#${att.passageId || '-'}`}
                            </td>
                            <td style={{ padding: '10px 12px' }}>
                              <strong className={att.wpm >= 45 ? 'text-green' : ''}>
                                {att.wpm} WPM
                              </strong>
                            </td>
                            <td style={{ padding: '10px 12px' }}>
                              <span className={att.accuracy >= 97 ? 'text-green' : ''}>
                                {att.accuracy}%
                              </span>
                            </td>
                            <td style={{ padding: '10px 12px' }} className="text-red">
                              {att.errorCount}
                            </td>
                            <td style={{ padding: '10px 12px', color: '#64748b' }}>
                              {formatDurationSeconds(att.timeTakenSeconds)}
                            </td>
                            <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                              {att.passed ? (
                                <span className="status-badge passed">PASS ✓</span>
                              ) : (
                                <span className="status-badge pending">TRY AGAIN</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div
              className="modal-footer"
              style={{
                backgroundColor: '#f8fafc',
                borderTop: '1px solid #e2e8f0',
                padding: '16px 24px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div>
                <button
                  type="button"
                  className="primary"
                  style={{
                    fontSize: '12px',
                    padding: '8px 16px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                  onClick={() => {
                    const emp = selectedEmp
                    setSelectedEmp(null)
                    void handleGeneratePassword(emp)
                  }}
                >
                  <KeyIcon size={14} />
                  <span>Generate Final Test Password</span>
                </button>
              </div>
              <button
                type="button"
                className="secondary"
                style={{ padding: '8px 18px' }}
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
