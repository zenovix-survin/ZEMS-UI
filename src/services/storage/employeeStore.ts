import type { Employee, Attendance } from '../../types/index.ts'

const EMP_DEPT_STORAGE_KEY = 'zenovix_emp_departments'
const EMP_DETAILS_STORAGE_KEY = 'zenovix_emp_extra_details'

// Map of empId or empCode -> department string
export function getStoredDepartments(): Record<string, string> {
  try {
    const raw = localStorage.getItem(EMP_DEPT_STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

export function saveEmployeeDepartment(
  employeeId?: number | string | null,
  employeeCode?: string | null,
  department?: string | null,
): void {
  if (!department || department === '—') return
  const cleanDept = department.trim()
  if (!cleanDept) return

  const map = getStoredDepartments()
  let changed = false

  if (employeeId !== undefined && employeeId !== null && employeeId !== '') {
    map[`id_${employeeId}`] = cleanDept
    changed = true
  }
  if (employeeCode) {
    const cleanCode = employeeCode.trim().toLowerCase()
    if (cleanCode) {
      map[`code_${cleanCode}`] = cleanDept
      changed = true
    }
  }

  if (changed) {
    try {
      localStorage.setItem(EMP_DEPT_STORAGE_KEY, JSON.stringify(map))
    } catch {
      // Ignore quota error
    }
  }
}

export function getEmployeeDepartment(
  employeeId?: number | string | null,
  employeeCode?: string | null,
): string | null {
  const map = getStoredDepartments()
  if (employeeId !== undefined && employeeId !== null && employeeId !== '') {
    const byId = map[`id_${employeeId}`]
    if (byId && byId !== '—') return byId
  }
  if (employeeCode) {
    const cleanCode = employeeCode.trim().toLowerCase()
    const byCode = map[`code_${cleanCode}`]
    if (byCode && byCode !== '—') return byCode
  }
  return null
}

// Extract departments from attendance items (e.g. { employeeId: 15, employeeCode: "emp17", department: "sw" })
export function extractDepartmentsFromAttendance(items: Attendance[]): void {
  if (!Array.isArray(items) || items.length === 0) return
  const map = getStoredDepartments()
  let changed = false

  for (const item of items) {
    const dept = item.department?.trim()
    if (dept && dept !== '—') {
      if (item.employeeId) {
        map[`id_${item.employeeId}`] = dept
        changed = true
      }
      if (item.employeeCode) {
        map[`code_${item.employeeCode.trim().toLowerCase()}`] = dept
        changed = true
      }
    }
  }

  if (changed) {
    try {
      localStorage.setItem(EMP_DEPT_STORAGE_KEY, JSON.stringify(map))
    } catch {
      // Ignore quota error
    }
  }
}

// Stored extended employee details (DOB, blood group, phone, address, emergency contact, etc.)
export function getStoredEmployeeDetails(
  employeeId?: number | string | null,
  employeeCode?: string | null,
): Partial<Employee> | null {
  try {
    const raw = localStorage.getItem(EMP_DETAILS_STORAGE_KEY)
    if (!raw) return null
    const dict = JSON.parse(raw) as Record<string, Partial<Employee>>

    if (employeeId) {
      const byId = dict[`id_${employeeId}`]
      if (byId) return byId
    }
    if (employeeCode) {
      const byCode = dict[`code_${employeeCode.trim().toLowerCase()}`]
      if (byCode) return byCode
    }
    return null
  } catch {
    return null
  }
}

export function saveStoredEmployeeDetails(
  employeeId: number | string | null | undefined,
  employeeCode: string | null | undefined,
  details: Partial<Employee>,
): void {
  try {
    const raw = localStorage.getItem(EMP_DETAILS_STORAGE_KEY)
    const dict: Record<string, Partial<Employee>> = raw ? JSON.parse(raw) : {}

    if (employeeId) {
      const key = `id_${employeeId}`
      dict[key] = { ...(dict[key] || {}), ...details }
    }
    if (employeeCode) {
      const key = `code_${employeeCode.trim().toLowerCase()}`
      dict[key] = { ...(dict[key] || {}), ...details }
    }

    localStorage.setItem(EMP_DETAILS_STORAGE_KEY, JSON.stringify(dict))

    if (details.department) {
      saveEmployeeDepartment(employeeId, employeeCode, details.department)
    }
  } catch {
    // Ignore quota error
  }
}

export function enrichEmployeeWithStore(e: Employee): Employee {
  const storedDetails = getStoredEmployeeDetails(e.id, e.employeeCode)
  const storedDept = getEmployeeDepartment(e.id, e.employeeCode)

  const resolvedDept =
    e.department && e.department !== '—'
      ? e.department
      : storedDept || storedDetails?.department || e.department || null

  const resolvedPhone = e.phone || e.phoneNumber || storedDetails?.phone || storedDetails?.phoneNumber || null
  const resolvedDob = e.dob || e.dateOfBirth || storedDetails?.dob || storedDetails?.dateOfBirth || undefined
  const resolvedJoinDate = e.joinDate || storedDetails?.joinDate || undefined
  const resolvedBloodGroup = e.bloodGroup || storedDetails?.bloodGroup || undefined
  const resolvedAddress = e.address || storedDetails?.address || undefined

  const resolvedEmg = e.emergencyContact || storedDetails?.emergencyContact || (
    storedDetails?.emergencyContactName || storedDetails?.emergencyContactNumber ? {
      name: storedDetails.emergencyContactName || 'Emergency Contact',
      phone: storedDetails.emergencyContactNumber || '',
      relation: 'Family',
    } : undefined
  )

  return {
    ...e,
    ...(storedDetails || {}),
    id: e.id,
    employeeCode: e.employeeCode,
    fullName: e.fullName || storedDetails?.fullName || '',
    email: e.email ?? storedDetails?.email ?? null,
    department: resolvedDept,
    designation: e.designation || storedDetails?.designation || null,
    phone: resolvedPhone,
    phoneNumber: resolvedPhone,
    dob: resolvedDob,
    dateOfBirth: resolvedDob,
    joinDate: resolvedJoinDate,
    bloodGroup: resolvedBloodGroup,
    address: resolvedAddress,
    emergencyContactName: e.emergencyContactName || storedDetails?.emergencyContactName || resolvedEmg?.name || undefined,
    emergencyContactNumber: e.emergencyContactNumber || storedDetails?.emergencyContactNumber || resolvedEmg?.phone || undefined,
    emergencyContact: resolvedEmg,
  }
}
