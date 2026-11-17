import React from 'react'
import type { Employee, Shift } from '../../types/index.ts'
import {
  resolveDepartment,
  resolveDesignation,
  resolveShiftName,
  isEmployeeActive,
} from '../../utils/employeeHelpers.ts'
import {
  CloseIcon,
  EditIcon,
  ProfileIcon,
  BriefcaseIcon,
  PhoneIcon,
  MailIcon,
  MapPinIcon,
  CalendarIcon,
  ShieldIcon,
} from './Icons.tsx'

interface EmployeeDetailsModalProps {
  employee: Employee | null
  shifts: Shift[]
  onClose: () => void
  onEdit?: (employee: Employee) => void
}

export const EmployeeDetailsModal: React.FC<EmployeeDetailsModalProps> = ({
  employee,
  shifts,
  onClose,
  onEdit,
}) => {
  if (!employee) return null

  const active = isEmployeeActive(employee)
  const deptName = resolveDepartment(employee)
  const desigName = resolveDesignation(employee)
  const shiftName = resolveShiftName(employee, shifts)

  const initials = (employee.fullName || employee.employeeCode || 'EM')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-content"
        style={{ maxWidth: '780px', width: '92%', maxHeight: '90vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              className="profile-large-avatar"
              style={{ width: '48px', height: '48px', fontSize: '18px' }}
            >
              {initials}
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ margin: 0, fontSize: '18px' }}>{employee.fullName}</h3>
                <span className={`badge ${active ? 'green' : 'gray'}`}>
                  {active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p style={{ margin: '2px 0 0 0', color: '#64748b', fontSize: '13px' }}>
                {desigName ? `${desigName} • ` : ''}
                {deptName !== '—' ? deptName : 'Department Not Assigned'}
              </p>
            </div>
          </div>
          <button className="close-btn" onClick={onClose} aria-label="Close">
            <CloseIcon size={20} />
          </button>
        </div>

        {/* Details Grid */}
        <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Section 1: Employment Details */}
          <div className="panel" style={{ padding: '16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
            <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <BriefcaseIcon size={16} /> Employment & Organization
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Employee ID</span>
                <strong style={{ fontSize: '14px', color: '#1e293b' }}>{employee.employeeCode || `EMP${employee.id}`}</strong>
              </div>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Department</span>
                <strong style={{ fontSize: '14px', color: '#0369a1' }}>{deptName}</strong>
              </div>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Designation</span>
                <strong style={{ fontSize: '14px', color: '#1e293b' }}>{desigName || '—'}</strong>
              </div>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Assigned Shift</span>
                <span className="badge blue" style={{ background: '#e0f2fe', color: '#0369a1', marginTop: '2px', display: 'inline-block' }}>
                  {shiftName}
                </span>
              </div>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Date of Joining</span>
                <strong style={{ fontSize: '14px', color: '#1e293b' }}>{employee.joinDate || '—'}</strong>
              </div>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Official Email</span>
                <span style={{ fontSize: '14px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <MailIcon size={13} style={{ color: '#64748b' }} />
                  {employee.email || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Section 2: Personal Information */}
          <div className="panel" style={{ padding: '16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
            <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ProfileIcon size={16} /> Personal Information
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Full Name</span>
                <strong style={{ fontSize: '14px', color: '#1e293b' }}>{employee.fullName || '—'}</strong>
              </div>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Date of Birth</span>
                <span style={{ fontSize: '14px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <CalendarIcon size={13} style={{ color: '#64748b' }} />
                  {employee.dob || employee.dateOfBirth || '—'}
                </span>
              </div>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Blood Group</span>
                <span className="badge red" style={{ background: '#fee2e2', color: '#b91c1c', marginTop: '2px', display: 'inline-block', fontWeight: 600 }}>
                  {employee.bloodGroup || '—'}
                </span>
              </div>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Contact Phone</span>
                <span style={{ fontSize: '14px', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <PhoneIcon size={13} style={{ color: '#64748b' }} />
                  {employee.phone || employee.phoneNumber || '—'}
                </span>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Residential Address</span>
                <span style={{ fontSize: '14px', color: '#1e293b', display: 'flex', alignItems: 'flex-start', gap: '4px', marginTop: '2px' }}>
                  <MapPinIcon size={14} style={{ color: '#64748b', marginTop: '2px', flexShrink: 0 }} />
                  {employee.address || '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Section 3: Emergency Contact Details */}
          <div className="panel" style={{ padding: '16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
            <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <ShieldIcon size={16} /> Emergency Contact
            </h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Contact Person Name</span>
                <strong style={{ fontSize: '14px', color: '#1e293b' }}>
                  {employee.emergencyContact?.name || employee.emergencyContactName || '—'}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Relationship</span>
                <strong style={{ fontSize: '14px', color: '#1e293b' }}>
                  {employee.emergencyContact?.relation || 'Family'}
                </strong>
              </div>
              <div>
                <span style={{ fontSize: '12px', color: '#64748b', display: 'block' }}>Emergency Phone</span>
                <span style={{ fontSize: '14px', color: '#b91c1c', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                  <PhoneIcon size={13} style={{ color: '#b91c1c' }} />
                  {employee.emergencyContact?.phone || employee.emergencyContactNumber || '—'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="modal-actions" style={{ padding: '16px 24px', borderTop: '1px solid #e2e8f0' }}>
          <button type="button" className="secondary" onClick={onClose}>
            Close
          </button>
          {onEdit && (
            <button
              type="button"
              className="primary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              onClick={() => {
                onClose()
                onEdit(employee)
              }}
            >
              <EditIcon size={14} />
              Edit Employee Details
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
