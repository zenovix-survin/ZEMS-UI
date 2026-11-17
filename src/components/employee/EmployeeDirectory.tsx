import { useEffect, useState } from 'react'
import type { Employee, Shift } from '../../types/index.ts'
import {
  api,
  isEmployeeActive,
  resolveShiftName,
  resolveDepartment,
  resolveDesignation,
} from '../../services/api.ts'
import {
  SearchIcon,
  DirectoryIcon,
  BuildingIcon,
  BriefcaseIcon,
  MailIcon,
  PhoneIcon,
  CloseIcon,
} from '../common/Icons.tsx'

export function EmployeeDirectory() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [shifts, setShifts] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [departmentFilter, setDepartmentFilter] = useState('All')
  const [selectedColleague, setSelectedColleague] = useState<Employee | null>(null)

  useEffect(() => {
    async function load() {
      setLoading(true)
      setError('')
      try {
        const [data, shiftsData] = await Promise.all([
          api.getDirectory(),
          api.getShifts(),
        ])
        setEmployees(Array.isArray(data) ? data : [])
        setShifts(Array.isArray(shiftsData) ? shiftsData : [])
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not load directory')
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [])

  // Extract unique departments
  const departments = [
    'All',
    ...Array.from(
      new Set(
        employees
          .map((e) => {
            const d = resolveDepartment(e)
            return d === '—' ? null : d
          })
          .filter((d): d is string => Boolean(d)),
      ),
    ),
  ]

  // Filter employees
  const filtered = employees.filter((e) => {
    const q = search.toLowerCase().trim()
    const empDept = resolveDepartment(e)
    const empDesig = resolveDesignation(e)
    const matchesSearch =
      !q ||
      e.fullName.toLowerCase().includes(q) ||
      e.employeeCode.toLowerCase().includes(q) ||
      (e.email && e.email.toLowerCase().includes(q)) ||
      (empDesig && empDesig.toLowerCase().includes(q)) ||
      (empDept !== '—' && empDept.toLowerCase().includes(q))

    const matchesDept = departmentFilter === 'All' || empDept === departmentFilter
    return matchesSearch && matchesDept
  })

  return (
    <div className="section-container">
      {/* Directory Header Bar */}
      <div className="directory-header-card">
        <div>
          <h2>
            <DirectoryIcon size={20} style={{ verticalAlign: 'middle', marginRight: '8px' }} />
            Company Employee Directory
          </h2>
          <p>Browse and connect with your colleagues across departments</p>
        </div>
        <div className="directory-summary-badge">
          <span>Total Colleagues:</span>
          <strong>{employees.length}</strong>
        </div>
      </div>

      {error && (
        <div className="alert error">
          <span>{error}</span>
          <button onClick={() => setError('')}>Dismiss</button>
        </div>
      )}

      {/* Search and Filters */}
      <div className="directory-controls">
        <div className="search-bar-wrap">
          <SearchIcon size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Search colleagues by name, code, designation, or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button className="clear-search-btn" onClick={() => setSearch('')}>
              ✕
            </button>
          )}
        </div>

        <div className="dept-filter-wrap">
          <label>Department:</label>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
          >
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Employee Cards Grid */}
      {loading ? (
        <div className="empty-state-box">
          <p>Loading employee directory...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state-box">
          <p>No colleagues match your search criteria "{search}".</p>
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setSearch('')
              setDepartmentFilter('All')
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="colleagues-grid">
          {filtered.map((emp) => {
            const initials = emp.fullName
              .split(' ')
              .map((n) => n[0])
              .slice(0, 2)
              .join('')
              .toUpperCase()
            const active = isEmployeeActive(emp)

            return (
              <div key={emp.id} className="colleague-card">
                <div className="colleague-card-header">
                  <div className="colleague-avatar">{initials}</div>
                  <div className="colleague-title-info">
                    <h4>{emp.fullName}</h4>
                    <span className="colleague-code">{emp.employeeCode}</span>
                  </div>
                  <span className={`status-pill ${active ? 'active' : 'inactive'}`}>
                    {active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="colleague-details">
                  <div className="detail-item">
                    <BriefcaseIcon size={14} />
                    <span>{resolveDesignation(emp)}</span>
                  </div>
                  <div className="detail-item">
                    <BuildingIcon size={14} />
                    <span>{resolveDepartment(emp) === '—' ? '' : resolveDepartment(emp)}</span>
                  </div>
                  {emp.email && (
                    <div className="detail-item">
                      <MailIcon size={14} />
                      <a href={`mailto:${emp.email}`} className="email-link">
                        {emp.email}
                      </a>
                    </div>
                  )}
                  {emp.phone && (
                    <div className="detail-item">
                      <PhoneIcon size={14} />
                      <span>{emp.phone}</span>
                    </div>
                  )}
                </div>

                <div className="colleague-card-footer">
                  <button
                    type="button"
                    className="secondary view-profile-btn"
                    onClick={() => setSelectedColleague(emp)}
                  >
                    View Details
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Colleague Details Modal */}
      {selectedColleague && (
        <div className="modal-backdrop" onClick={() => setSelectedColleague(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="colleague-avatar large">
                  {selectedColleague.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </div>
                <div>
                  <h3 style={{ margin: 0 }}>{selectedColleague.fullName}</h3>
                  <span style={{ color: '#64748b', fontSize: '13px' }}>
                    {selectedColleague.employeeCode} • {selectedColleague.designation}
                  </span>
                </div>
              </div>
              <button
                className="close-btn"
                onClick={() => setSelectedColleague(null)}
                aria-label="Close"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="detail-grid">
                <div className="detail-block">
                  <label>Department</label>
                  <strong>{selectedColleague.department || '—'}</strong>
                </div>
                <div className="detail-block">
                  <label>Designation</label>
                  <strong>{selectedColleague.designation || '—'}</strong>
                </div>
                <div className="detail-block">
                  <label>Email Address</label>
                  <strong>{selectedColleague.email || '—'}</strong>
                </div>
                <div className="detail-block">
                  <label>Phone Number</label>
                  <strong>{selectedColleague.phone || '—'}</strong>
                </div>
                <div className="detail-block">
                  <label>Joining Date</label>
                  <strong>{selectedColleague.joinDate || '—'}</strong>
                </div>
                <div className="detail-block">
                  <label>Work Shift</label>
                  <strong>{resolveShiftName(selectedColleague, shifts)}</strong>
                </div>
                {/* <div className="detail-block">
                  <label>Reporting Manager</label>
                  <strong>{selectedColleague.reportingManager || 'Management'}</strong>
                </div> */}
              </div>
            </div>

            <div style={{ textAlign: 'right', marginTop: '24px' }}>
              <button className="primary" onClick={() => setSelectedColleague(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
