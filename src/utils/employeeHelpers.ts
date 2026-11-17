import type { Employee, Shift } from '../types/index.ts'
import { getEmployeeDepartment, enrichEmployeeWithStore } from '../services/storage/employeeStore.ts'

export function resolveDepartment(emp: Partial<Employee> | null | undefined): string {
  if (!emp) return '—'
  const anyE = emp as unknown as Record<string, unknown>

  const directCandidates = [
    emp.department,
    anyE.department,
    anyE.Department,
    anyE.departmentName,
    anyE.DepartmentName,
    anyE.dept,
    anyE.Dept,
    anyE.deptName,
    anyE.DeptName,
    anyE.department_name,
    anyE.Department_Name,
    anyE.departmentTitle,
    anyE.DepartmentTitle,
  ]

  for (const c of directCandidates) {
    if (typeof c === 'string' && c.trim() && c.trim() !== '—') {
      return c.trim()
    }
  }

  const objCandidates = [anyE.department, anyE.Department, anyE.dept, anyE.Dept]
  for (const obj of objCandidates) {
    if (obj && typeof obj === 'object') {
      const rec = obj as Record<string, unknown>
      const name =
        rec.name ||
        rec.Name ||
        rec.departmentName ||
        rec.DepartmentName ||
        rec.deptName ||
        rec.DeptName ||
        rec.title ||
        rec.Title
      if (typeof name === 'string' && name.trim() && name.trim() !== '—') {
        return name.trim()
      }
    }
  }

  // Check stored department mapping (e.g. populated from attendance or earlier inputs)
  const stored = getEmployeeDepartment(emp.id, emp.employeeCode)
  if (stored && stored !== '—') {
    return stored
  }

  return '—'
}

export function resolveDesignation(emp: Partial<Employee> | null | undefined): string {
  if (!emp) return ''
  const anyE = emp as unknown as Record<string, unknown>
  const directCandidates = [
    emp.designation,
    anyE.designation,
    anyE.Designation,
    anyE.designationName,
    anyE.DesignationName,
    anyE.designationTitle,
    anyE.DesignationTitle,
    anyE.title,
    anyE.Title,
    anyE.position,
    anyE.Position,
    anyE.role,
    anyE.Role,
  ]
  for (const c of directCandidates) {
    if (typeof c === 'string' && c.trim()) {
      return c.trim()
    }
  }
  return ''
}

export function resolveShiftName(
  emp: Partial<Employee> | null | undefined,
  shifts?: Shift[] | null,
): string {
  if (!emp) return 'Regular'
  const anyE = emp as unknown as Record<string, unknown>

  const directCandidates = [
    emp.shiftName,
    anyE.shiftName,
    anyE.ShiftName,
    anyE.shift,
    anyE.Shift,
  ]

  for (const c of directCandidates) {
    if (typeof c === 'string' && c.trim()) {
      return c.trim()
    }
    if (c && typeof c === 'object') {
      const rec = c as Record<string, unknown>
      const name = rec.name || rec.Name || rec.shiftName || rec.ShiftName
      if (typeof name === 'string' && name.trim()) {
        return name.trim()
      }
    }
  }

  const shiftId = Number(
    emp.shiftId ||
      anyE.shiftId ||
      anyE.ShiftId ||
      (anyE.shift && (anyE.shift as Record<string, unknown>).id) ||
      (anyE.Shift && (anyE.Shift as Record<string, unknown>).Id),
  )

  if (Array.isArray(shifts) && shifts.length > 0 && !isNaN(shiftId) && shiftId > 0) {
    const matched = shifts.find(
      (s) =>
        s.id === shiftId ||
        (s as unknown as { shiftId?: number }).shiftId === shiftId,
    )
    if (matched) {
      return (
        matched.name ||
        matched.shiftName ||
        (matched as unknown as { shiftTitle?: string }).shiftTitle ||
        `Shift #${shiftId}`
      )
    }
  }

  if (shiftId === 1) return 'Morning (09:00 - 18:00)'
  if (shiftId === 2) return 'Evening (13:00 - 22:00)'
  if (shiftId === 3) return 'Night (21:00 - 06:00)'
  if (!isNaN(shiftId) && shiftId > 0) return `Shift #${shiftId}`

  return 'Regular'
}

export function isEmployeeActive(emp: Partial<Employee> | null | undefined): boolean {
  if (!emp) return false
  const anyE = emp as unknown as Record<string, unknown>

  if (typeof emp.isActive === 'boolean') return emp.isActive
  if (typeof anyE.isActive === 'boolean') return anyE.isActive
  if (typeof anyE.IsActive === 'boolean') return anyE.IsActive
  if (typeof anyE.active === 'boolean') return anyE.active
  if (typeof anyE.Active === 'boolean') return anyE.Active

  const status = anyE.status !== undefined ? anyE.status : anyE.Status
  if (typeof status === 'number') {
    return status === 1
  }
  if (typeof status === 'string') {
    const sLower = status.toLowerCase()
    return sLower.includes('active') || sLower.includes('enabled')
  }

  return true
}

export function normalizeEmployee(e: Employee | null | undefined): Employee {
  if (!e) return e as unknown as Employee
  const anyE = e as unknown as Record<string, unknown>

  const rawDept = resolveDepartment(e)
  const dept = rawDept === '—' ? null : rawDept
  const desig = resolveDesignation(e) || null

  const code =
    e.employeeCode ||
    anyE.EmployeeCode ||
    anyE.code ||
    anyE.Code ||
    anyE.empCode ||
    anyE.EmpCode ||
    anyE.username ||
    anyE.Username ||
    anyE.userName ||
    anyE.UserName ||
    `EMP${e.id || anyE.Id || ''}`

  const id = Number(e.id || anyE.Id || anyE.employeeId || anyE.EmployeeId || 0)
  const fullName = String(e.fullName || anyE.FullName || anyE.name || anyE.Name || code)
  const email =
    (typeof e.email === 'string' && e.email) ||
    (typeof anyE.Email === 'string' && anyE.Email) ||
    null
  const shiftId = Number(
    e.shiftId ||
      anyE.ShiftId ||
      (anyE.shift && (anyE.shift as Record<string, unknown>).id) ||
      (anyE.Shift && (anyE.Shift as Record<string, unknown>).Id) ||
      1,
  )

  const rawPhone =
    e.phone ||
    e.phoneNumber ||
    anyE.phoneNumber ||
    anyE.PhoneNumber ||
    anyE.phone ||
    anyE.Phone ||
    null
  const phone = typeof rawPhone === 'string' && rawPhone.trim() ? rawPhone.trim() : null

  let rawDob =
    e.dob ||
    e.dateOfBirth ||
    anyE.dateOfBirth ||
    anyE.DateOfBirth ||
    anyE.dob ||
    anyE.Dob ||
    ''
  if (typeof rawDob === 'string' && rawDob.includes('T')) {
    rawDob = rawDob.split('T')[0]
  }
  const dob = typeof rawDob === 'string' && rawDob.trim() ? rawDob.trim() : undefined

  let rawJoinDate =
    e.joinDate ||
    anyE.joinDate ||
    anyE.JoinDate ||
    anyE.join_date ||
    anyE.Join_Date ||
    ''
  if (typeof rawJoinDate === 'string' && rawJoinDate.includes('T')) {
    rawJoinDate = rawJoinDate.split('T')[0]
  }
  const joinDate = typeof rawJoinDate === 'string' && rawJoinDate.trim() ? rawJoinDate.trim() : undefined

  const rawBlood = e.bloodGroup || anyE.bloodGroup || anyE.BloodGroup || ''
  const bloodGroup = typeof rawBlood === 'string' && rawBlood.trim() ? rawBlood.trim() : undefined

  const rawAddress = e.address || anyE.address || anyE.Address || ''
  const address = typeof rawAddress === 'string' && rawAddress.trim() ? rawAddress.trim() : undefined

  const rawEmgObj = (e.emergencyContact || anyE.emergencyContact || anyE.EmergencyContact) as Record<string, unknown> | undefined
  const emgName = (
    e.emergencyContact?.name ||
    e.emergencyContactName ||
    anyE.emergencyContactName ||
    anyE.EmergencyContactName ||
    rawEmgObj?.name ||
    rawEmgObj?.Name ||
    ''
  ) as string
  const emgPhone = (
    e.emergencyContact?.phone ||
    e.emergencyContactNumber ||
    anyE.emergencyContactNumber ||
    anyE.EmergencyContactNumber ||
    rawEmgObj?.phone ||
    rawEmgObj?.Phone ||
    ''
  ) as string
  const emgRelation = (
    e.emergencyContact?.relation ||
    rawEmgObj?.relation ||
    rawEmgObj?.Relation ||
    'Family'
  ) as string

  const emergencyContact = (emgName || emgPhone) ? {
    name: emgName.trim(),
    phone: emgPhone.trim(),
    relation: emgRelation.trim(),
  } : undefined

  const normalized: Employee = {
    ...e,
    id: id || e.id,
    employeeCode: String(code),
    fullName,
    email,
    shiftId,
    department: dept,
    designation: desig,
    phone,
    phoneNumber: phone,
    dob,
    dateOfBirth: dob,
    joinDate,
    bloodGroup,
    address,
    emergencyContactName: emgName.trim() || undefined,
    emergencyContactNumber: emgPhone.trim() || undefined,
    emergencyContact,
  }

  return enrichEmployeeWithStore(normalized)
}
