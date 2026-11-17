import type { Employee, Punch } from '../types/index.ts'
import { formatDate, formatTimeOnly } from '../services/api.ts'

interface PunchLogsPageProps {
  employees: Employee[]
  selectedEmployee: string
  punches: Punch[]
  onSelectEmployee: (employeeId: string) => void
}

export function PunchLogsPage({
  employees,
  selectedEmployee,
  punches,
  onSelectEmployee,
}: PunchLogsPageProps) {
  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Biometric Punch Logs</h2>
          <p>Raw hardware event logs captured from fingerprint & facial scanners</p>
        </div>
      </div>

      <div className="filters">
        <label>
          Select Employee
          <select
            value={selectedEmployee}
            onChange={(e) => onSelectEmployee(e.target.value)}
          >
            <option value="">Choose employee...</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.employeeCode} — {e.fullName}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>EMPLOYEE</th>
              <th>DATE</th>
              <th>PUNCH TIME (IST)</th>
              <th>PUNCH TYPE</th>
              <th>TERMINAL / GATE</th>
            </tr>
          </thead>
          <tbody>
            {punches.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>
                    {employees.find((e) => e.id === p.employeeId)?.fullName ??
                      `Employee ${p.employeeId}`}
                  </strong>
                </td>
                <td>
                  <strong>
                    {formatDate(
                      p.punchTimeUtc ||
                        (p as unknown as { punchTime?: string; date?: string }).punchTime ||
                        (p as unknown as { punchTime?: string; date?: string }).date,
                    )}
                  </strong>
                </td>
                <td>{formatTimeOnly(p.punchTimeUtc || (p as unknown as { punchTime?: string }).punchTime)}</td>
                <td>
                  <span
                    className={`badge ${
                      (p.punchType || (p as unknown as { type?: string }).type || '').toLowerCase() === 'in'
                        ? 'green'
                        : 'blue'
                    }`}
                  >
                    {(p.punchType || (p as unknown as { type?: string }).type || 'IN').toUpperCase()}
                  </span>
                </td>
                <td>
                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                    {p.deviceId || (p as unknown as { device?: string }).device || 'BIO-GATE-MAIN'}
                  </span>
                </td>
              </tr>
            ))}
            {selectedEmployee && punches.length === 0 && (
              <tr>
                <td colSpan={5} className="empty">
                  No punch records found for this employee.
                </td>
              </tr>
            )}
            {!selectedEmployee && (
              <tr>
                <td colSpan={5} className="empty">
                  Select an employee from the dropdown above to load punch logs.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
