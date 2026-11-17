import { useState } from 'react'
import type { Employee, Shift } from '../types/index.ts'
import {
  api,
  today,
  resolveShiftName,
  isEmployeeActive,
  resolveDepartment,
  resolveDesignation,
} from '../services/api.ts'
import {
  PlusIcon,
  EditIcon,
  EyeIcon,
  CloseIcon,
  KeyIcon,
  SearchIcon,
  BriefcaseIcon,
  ProfileIcon,
  ShieldIcon,
} from '../components/common/Icons.tsx'
import { EmployeeDetailsModal } from '../components/common/EmployeeDetailsModal.tsx'

interface EmployeesPageProps {
  employees: Employee[]
  shifts: Shift[]
  onRefresh: () => Promise<void>
}

export function EmployeesPage({
  employees,
  shifts,
  onRefresh,
}: EmployeesPageProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [showAddForm, setShowAddForm] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // View Details Modal State
  const [selectedViewEmployee, setSelectedViewEmployee] = useState<Employee | null>(null)

  // Comprehensive Add Employee Form State
  const [employeeCode, setEmployeeCode] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState('')
  const [designation, setDesignation] = useState('')
  const [selectedShiftId, setSelectedShiftId] = useState<number>(1)
  const [joinDate] = useState(today())
  const [dob, setDob] = useState('')
  const [bloodGroup, setBloodGroup] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [emergencyName, setEmergencyName] = useState('')
  const [emergencyRelation, setEmergencyRelation] = useState('')
  const [emergencyPhone, setEmergencyPhone] = useState('')

  // Comprehensive Edit Employee Form State
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)
  const [editName, setEditName] = useState('')
  const [editEmail, setEditEmail] = useState('')
  const [editDepartment, setEditDepartment] = useState('')
  const [editDesignation, setEditDesignation] = useState('')
  const [editShiftId, setEditShiftId] = useState<number>(1)
  const [editDob, setEditDob] = useState('')
  const [editBloodGroup, setEditBloodGroup] = useState('')
  const [editPhone, setEditPhone] = useState('')
  const [editAddress, setEditAddress] = useState('')
  const [editEmergencyName, setEditEmergencyName] = useState('')
  const [editEmergencyRelation, setEditEmergencyRelation] = useState('')
  const [editEmergencyPhone, setEditEmergencyPhone] = useState('')

  // Generated Credentials Modal State
  const [newCredentials, setNewCredentials] = useState<{
    fullName: string
    employeeCode: string
    username: string
    email: string
    password?: string
    shiftName?: string
  } | null>(null)
  const [copiedCreds, setCopiedCreds] = useState(false)

  const startEditing = (emp: Employee) => {
    setEditingEmployee(emp)
    setEditName(emp.fullName || '')
    setEditEmail(emp.email ?? '')
    const dept = resolveDepartment(emp)
    setEditDepartment(dept === '—' ? '' : dept)
    setEditDesignation(resolveDesignation(emp))
    setEditShiftId(emp.shiftId || 1)
    setEditDob(emp.dob || '')
    setEditBloodGroup(emp.bloodGroup || '')
    setEditPhone(emp.phone || '')
    setEditAddress(emp.address || '')
    setEditEmergencyName(emp.emergencyContact?.name || '')
    setEditEmergencyRelation(emp.emergencyContact?.relation || '')
    setEditEmergencyPhone(emp.emergencyContact?.phone || '')
  }

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingEmployee) return
    setError('')
    setSuccess('')
    setLoading(true)

    try {
      const trimmedEmail = editEmail.trim()
      const payload: Partial<Employee> = {
        fullName: editName.trim(),
        email: trimmedEmail || null,
        department: editDepartment.trim() || null,
        designation: editDesignation.trim() || null,
        shiftId: Number(editShiftId) || editingEmployee.shiftId || 1,
        dob: editDob || undefined,
        bloodGroup: editBloodGroup.trim() || undefined,
        phone: editPhone.trim() || undefined,
        address: editAddress.trim() || undefined,
        emergencyContact: {
          name: editEmergencyName.trim() || 'Emergency Contact',
          relation: editEmergencyRelation.trim() || 'Family',
          phone: editEmergencyPhone.trim(),
        },
      }

      await api.updateEmployee(editingEmployee.id, payload)
      setSuccess(`Employee ${editName.trim()} updated successfully.`)
      setEditingEmployee(null)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update employee')
    } finally {
      setLoading(false)
    }
  }

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    const code = employeeCode.trim()
    const name = fullName.trim()
    const trimmedEmail = email.trim()

    if (!code || !name) {
      setError('Employee Code and Full Name are required.')
      return
    }

    if (trimmedEmail && !trimmedEmail.includes('@')) {
      setError('Please provide a valid email address.')
      return
    }

    setLoading(true)
    try {
      const chosenShiftId = Number(selectedShiftId) || 1
      const created = await api.createEmployee({
        employeeCode: code,
        fullName: name,
        email: trimmedEmail || null,
        shiftId: chosenShiftId,
        department: department.trim() || null,
        designation: designation.trim() || null,
        joinDate,
      })

      // Also persist additional fields if provided
      if (dob || bloodGroup || phone || address || emergencyPhone) {
        await api.updateEmployee(created.id, {
          dob: dob || undefined,
          bloodGroup: bloodGroup.trim() || undefined,
          phone: phone.trim() || undefined,
          address: address.trim() || undefined,
          emergencyContact: {
            name: emergencyName.trim() || 'Emergency Contact',
            relation: emergencyRelation.trim() || 'Family',
            phone: emergencyPhone.trim(),
          },
        }).catch(() => {})
      }

      const assignedShift = shifts.find((s) => s.id === chosenShiftId)
      const shiftDisplayName =
        assignedShift?.name ||
        assignedShift?.shiftName ||
        (chosenShiftId === 1 ? 'Morning Shift' : `Shift #${chosenShiftId}`)

      setNewCredentials({
        fullName: created.fullName || name,
        employeeCode: created.employeeCode || code,
        username: code,
        email: trimmedEmail || `${code.toLowerCase()}@company.com`,
        password: created.password,
        shiftName: shiftDisplayName,
      })

      // Reset form
      setEmployeeCode('')
      setFullName('')
      setEmail('')
      setDepartment('')
      setDesignation('')
      setDob('')
      setBloodGroup('')
      setPhone('')
      setAddress('')
      setEmergencyName('')
      setEmergencyRelation('')
      setEmergencyPhone('')
      setShowAddForm(false)

      await onRefresh()
      setSuccess(`Employee ${name} created successfully!`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add employee')
    } finally {
      setLoading(false)
    }
  }

  const toggleEmployee = async (e: Employee) => {
    setError('')
    setSuccess('')
    try {
      const updated = await api.toggleEmployeeStatus(e)
      const newStatus = isEmployeeActive(updated) ? 'enabled' : 'disabled'
      setSuccess(`Employee ${e.fullName} has been ${newStatus}.`)
      await onRefresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed')
    }
  }

  const filteredEmployees = employees.filter((e) => {
    if (!searchTerm.trim()) return true
    const term = searchTerm.toLowerCase()
    const name = (e.fullName || '').toLowerCase()
    const code = (e.employeeCode || '').toLowerCase()
    const dept = resolveDepartment(e).toLowerCase()
    const desig = resolveDesignation(e).toLowerCase()
    const mail = (e.email || '').toLowerCase()
    return (
      name.includes(term) ||
      code.includes(term) ||
      dept.includes(term) ||
      desig.includes(term) ||
      mail.includes(term)
    )
  })

  return (
    <section className="panel">
      <div className="panel-heading" style={{ flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2>Employee Directory & Management</h2>
          <p>{employees.length} active and registered staff members</p>
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <div style={{ position: 'relative' }}>
            <SearchIcon
              size={14}
              style={{ position: 'absolute', left: '10px', top: '10px', color: '#94a3b8' }}
            />
            <input
              type="text"
              placeholder="Search employee, code, dept..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ paddingLeft: '32px', fontSize: '13px', width: '220px' }}
            />
          </div>
          <button
            type="button"
            className="primary"
            onClick={() => setShowAddForm(!showAddForm)}
          >
            <PlusIcon size={16} />
            {showAddForm ? 'Cancel Form' : 'Add Employee'}
          </button>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {success && <div className="alert success">{success}</div>}

      {/* COMPREHENSIVE ADD EMPLOYEE FORM */}
      {showAddForm && (
        <form
          className="form-grid"
          onSubmit={handleCreateEmployee}
          style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            padding: '24px',
            marginBottom: '24px',
          }}
        >
          <div style={{ gridColumn: '1 / -1', marginBottom: '8px' }}>
            <h3 style={{ margin: '0 0 4px 0', fontSize: '16px' }}>Add New Employee</h3>
          
          </div>

          {/* Group 1: Identity & Work */}
          <div style={{ gridColumn: '1 / -1', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px', marginBottom: '8px' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#0369a1', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <BriefcaseIcon size={15} /> 1. Employment Details
            </span>
          </div>

          <div className="employee-form-grid">
  <label className="form-field">
    <span>Employee Code <b>*</b></span>
    <input
      required
      value={employeeCode}
      onChange={(e) => setEmployeeCode(e.target.value)}
      placeholder="e.g. emp17"
    />
  </label>

  <label className="form-field">
    <span>Full Name <b>*</b></span>
    <input
      required
      value={fullName}
      onChange={(e) => setFullName(e.target.value)}
      placeholder="e.g. John Doe"
    />
  </label>

  <label className="form-field">
    <span>Official Email</span>
    <input
      type="email"
      value={email}
      onChange={(e) => setEmail(e.target.value)}
      placeholder="john@company.com"
    />
  </label>

  <label className="form-field">
    <span>Department</span>
    <input
      value={department}
      onChange={(e) => setDepartment(e.target.value)}
      placeholder="e.g. Software Development"
    />
  </label>

  <label className="form-field">
    <span>Designation</span>
    <input
      value={designation}
      onChange={(e) => setDesignation(e.target.value)}
      placeholder="e.g. Senior Developer"
    />
  </label>

  <label className="form-field">
    <span>Assigned Work Shift <b>*</b></span>
    <select
      required
      value={selectedShiftId}
      onChange={(e) => setSelectedShiftId(Number(e.target.value))}
    >
      {shifts.length > 0 ? (
        shifts.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name || s.shiftName || `Shift #${s.id}`} ({s.startTime} - {s.endTime})
          </option>
        ))
      ) : (
        <>
          <option value={1}>Morning Shift (09:00 - 18:00)</option>
          <option value={2}>Evening Shift (13:00 - 22:00)</option>
          <option value={3}>Night Shift (21:00 - 06:00)</option>
        </>
      )}
    </select>
  </label>
</div>

          

          <div className="form-actions" style={{ gridColumn: '1 / -1', marginTop: '12px' }}>
            <button
              className="secondary"
              type="button"
              onClick={() => setShowAddForm(false)}
            >
              Cancel
            </button>
            <button className="primary" type="submit" disabled={loading}>
              {loading ? 'Creating Employee...' : 'Save & Register Employee'}
            </button>
          </div>
        </form>
      )}

      {/* COMPREHENSIVE EDIT EMPLOYEE MODAL / FORM */}
      {editingEmployee && (
        <div className="modal-backdrop" onClick={() => setEditingEmployee(null)}>
          <div
            className="modal-content"
            style={{ maxWidth: '820px', width: '94%', maxHeight: '92vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>Edit Employee Details: {editingEmployee.fullName}</h3>
                <p style={{ margin: '4px 0 0 0', color: '#64748b', fontSize: '13px' }}>
                  Code: {editingEmployee.employeeCode}
                </p>
              </div>
              <button
                className="close-btn"
                onClick={() => setEditingEmployee(null)}
                aria-label="Close"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <form
              onSubmit={handleUpdateEmployee}
              style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}
            >
              {/* Group 1: Employment Details */}
              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <BriefcaseIcon size={16} /> Employment & Organization
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div className="form-group-modal">
                    <label>Full Name *</label>
                    <input
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  </div>
                  <div className="form-group-modal">
                    <label>Official Email</label>
                    <input
                      type="email"
                      value={editEmail}
                      onChange={(e) => setEditEmail(e.target.value)}
                    />
                  </div>
                  <div className="form-group-modal">
                    <label>Department</label>
                    <input
                      value={editDepartment}
                      onChange={(e) => setEditDepartment(e.target.value)}
                      placeholder="e.g. Software Development"
                    />
                  </div>
                  <div className="form-group-modal">
                    <label>Designation</label>
                    <input
                      value={editDesignation}
                      onChange={(e) => setEditDesignation(e.target.value)}
                      placeholder="e.g. Senior Engineer"
                    />
                  </div>
                  <div className="form-group-modal" style={{ gridColumn: '1 / -1' }}>
                    <label>Assigned Shift</label>
                    <select
                      value={editShiftId}
                      onChange={(e) => setEditShiftId(Number(e.target.value))}
                    >
                      {shifts.length > 0 ? (
                        shifts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name || s.shiftName || `Shift #${s.id}`} ({s.startTime} - {s.endTime})
                          </option>
                        ))
                      ) : (
                        <>
                          <option value={1}>Morning Shift (09:00 - 18:00)</option>
                          <option value={2}>Evening Shift (13:00 - 22:00)</option>
                          <option value={3}>Night Shift (21:00 - 06:00)</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>
              </div>

              {/* Group 2: Personal Details */}
              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ProfileIcon size={16} /> Personal Details
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div className="form-group-modal">
                    <label>Date of Birth</label>
                    <input
                      type="date"
                      value={editDob}
                      onChange={(e) => setEditDob(e.target.value)}
                    />
                  </div>
                  <div className="form-group-modal">
                    <label>Blood Group</label>
                    <select
                      value={editBloodGroup}
                      onChange={(e) => setEditBloodGroup(e.target.value)}
                    >
                      <option value="">Select Blood Group</option>
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                    </select>
                  </div>
                  <div className="form-group-modal">
                    <label>Contact Phone</label>
                    <input
                      type="tel"
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      placeholder="+91 98765 43210"
                    />
                  </div>
                  <div className="form-group-modal" style={{ gridColumn: '1 / -1' }}>
                    <label>Residential Address</label>
                    <textarea
                      rows={2}
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      placeholder="Enter full address..."
                    />
                  </div>
                </div>
              </div>

              {/* Group 3: Emergency Contact Details */}
              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldIcon size={16} /> Emergency Contact Details
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div className="form-group-modal">
                    <label>Contact Person Name</label>
                    <input
                      value={editEmergencyName}
                      onChange={(e) => setEditEmergencyName(e.target.value)}
                      placeholder="e.g. Jane Doe"
                    />
                  </div>
                  <div className="form-group-modal">
                    <label>Relationship</label>
                    <input
                      value={editEmergencyRelation}
                      onChange={(e) => setEditEmergencyRelation(e.target.value)}
                      placeholder="e.g. Spouse / Parent"
                    />
                  </div>
                  <div className="form-group-modal">
                    <label>Emergency Phone</label>
                    <input
                      type="tel"
                      value={editEmergencyPhone}
                      onChange={(e) => setEditEmergencyPhone(e.target.value)}
                      placeholder="+91 98765 43219"
                    />
                  </div>
                </div>
              </div>

              <div className="modal-actions" style={{ paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setEditingEmployee(null)}
                >
                  Cancel
                </button>
                <button className="primary" type="submit" disabled={loading}>
                  {loading ? 'Saving Changes...' : 'Save All Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Generated Credentials Modal */}
      {newCredentials && (
        <div className="modal-backdrop">
          <div className="modal-content" style={{ maxWidth: '520px', width: '90%' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    background: '#e0f2fe',
                    color: '#0284c7',
                    padding: '8px',
                    borderRadius: '8px',
                    display: 'flex',
                  }}
                >
                  <KeyIcon size={24} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '18px' }}>Employee Credentials Created</h3>
                  <p style={{ margin: 0, color: '#64748b', fontSize: '13px' }}>
                    Share these login credentials with the employee
                  </p>
                </div>
              </div>
              <button
                className="close-btn"
                onClick={() => setNewCredentials(null)}
                aria-label="Close"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: '#f8fafc', borderRadius: '6px' }}>
                <span style={{ color: '#64748b', fontSize: '13px' }}>Full Name</span>
                <strong>{newCredentials.fullName}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: '#f8fafc', borderRadius: '6px' }}>
                <span style={{ color: '#64748b', fontSize: '13px' }}>Employee Code / ID</span>
                <strong style={{ color: '#0284c7' }}>{newCredentials.employeeCode}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: '#f8fafc', borderRadius: '6px' }}>
                <span style={{ color: '#64748b', fontSize: '13px' }}>Login Username</span>
                <strong>{newCredentials.username}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: '#f8fafc', borderRadius: '6px' }}>
                <span style={{ color: '#64748b', fontSize: '13px' }}>Temporary Password</span>
                <strong style={{ color: '#16a34a' }}>{newCredentials.password || `${newCredentials.employeeCode}@123`}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', background: '#f8fafc', borderRadius: '6px' }}>
                <span style={{ color: '#64748b', fontSize: '13px' }}>Assigned Shift</span>
                <span>{newCredentials.shiftName}</span>
              </div>
            </div>

            <div className="modal-actions" style={{ padding: '16px 24px' }}>
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  const text = `Zenovix Portal Login:\nName: ${newCredentials.fullName}\nUsername: ${newCredentials.username}\nPassword: ${newCredentials.password || `${newCredentials.employeeCode}@123`}\nShift: ${newCredentials.shiftName}`
                  void navigator.clipboard.writeText(text)
                  setCopiedCreds(true)
                  setTimeout(() => setCopiedCreds(false), 3000)
                }}
              >
                {copiedCreds ? 'Copied to Clipboard!' : 'Copy Credentials'}
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => setNewCredentials(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW ALL DETAILS MODAL */}
      <EmployeeDetailsModal
        employee={selectedViewEmployee}
        shifts={shifts}
        onClose={() => setSelectedViewEmployee(null)}
        onEdit={(emp) => startEditing(emp)}
      />

      {/* EMPLOYEE TABLE */}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>EMPLOYEE</th>
              <th>CODE</th>
              <th>EMAIL</th>
              <th>DEPARTMENT</th>
              <th>WORK SHIFT</th>
              <th>STATUS</th>
              <th>ACTIONS</th>
            </tr>
          </thead>
          <tbody>
            {filteredEmployees.map((e) => {
              const active = isEmployeeActive(e)
              const shiftName = resolveShiftName(e, shifts)
              const deptName = resolveDepartment(e)
              const desigName = resolveDesignation(e)

              return (
                <tr key={e.id}>
                  <td>
                    <strong>{e.fullName}</strong>
                    <span className="subtext">{desigName}</span>
                  </td>
                  <td>{e.employeeCode}</td>
                  <td>{e.email || '—'}</td>
                  <td>
                    <span style={{ fontWeight: deptName !== '—' ? 600 : 400, color: deptName !== '—' ? '#0369a1' : 'inherit' }}>
                      {deptName}
                    </span>
                  </td>
                  <td>
                    <span
                      className="badge blue"
                      style={{ background: '#e0f2fe', color: '#0369a1' }}
                    >
                      {shiftName}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${active ? 'green' : 'gray'}`}>
                      {active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                      {/* BUTTON: View all employee related details at once */}
                      <button
                        type="button"
                        className="secondary"
                        style={{ padding: '4px 8px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        title="View all employee details"
                        onClick={() => setSelectedViewEmployee(e)}
                      >
                        <EyeIcon size={12} /> View Details
                      </button>

                      {/* BUTTON: Edit */}
                      <button
                        type="button"
                        className="secondary"
                        style={{ padding: '4px 8px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        title="Edit employee"
                        onClick={() => startEditing(e)}
                      >
                        <EditIcon size={12} /> Edit
                      </button>

                      {/* BUTTON: Enable / Disable */}
                      <button
                        type="button"
                        className="secondary"
                        style={{ padding: '4px 8px', fontSize: '12px' }}
                        onClick={() => void toggleEmployee(e)}
                      >
                        {active ? 'Disable' : 'Enable'}
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
            {filteredEmployees.length === 0 && (
              <tr>
                <td colSpan={7} className="empty">
                  No employees found matching &quot;{searchTerm}&quot;.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
