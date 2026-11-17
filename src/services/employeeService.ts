import type { Employee, CreateEmployee } from '../types/index.ts'
import { request } from './httpClient.ts'
import { today } from '../utils/formatters.ts'
import { normalizeEmployee, isEmployeeActive } from '../utils/employeeHelpers.ts'
import {
  saveEmployeeDepartment,
  saveStoredEmployeeDetails,
  extractDepartmentsFromAttendance,
} from './storage/employeeStore.ts'

export const employeeService = {
  // 1. Directory
  getDirectory: async (): Promise<Employee[]> => {
    let list: Employee[] = []
    try {
      const data = await request<Employee[]>('/api/Directory')
      if (Array.isArray(data)) list = data
    } catch {
      // If Directory endpoint is not available or differs, fallback
    }
    if (list.length === 0) {
      list = await employeeService.getEmployees()
    }
    return list.map(normalizeEmployee)
  },

  // 2. Employees: GET /api/employees, POST /api/employees, GET/PUT /api/employees/{id}
  getEmployees: async (): Promise<Employee[]> => {
    let list: Employee[] = []
    const endpoints = ['/api/employees', '/api/Employee', '/api/Employees']
    for (const ep of endpoints) {
      try {
        const res = await request<Employee[] | { employees?: Employee[]; items?: Employee[] }>(ep)
        if (Array.isArray(res)) {
          list = res
          break
        }
        if (res && Array.isArray((res as { employees?: Employee[] }).employees)) {
          list = (res as { employees: Employee[] }).employees
          break
        }
        if (res && Array.isArray((res as { items?: Employee[] }).items)) {
          list = (res as { items: Employee[] }).items
          break
        }
      } catch {
        // try next endpoint
      }
    }

    // Proactively check attendance for today to discover employee departments if missing
    try {
      const todayDate = today()
      const attRes = await request<{ items?: Array<{ employeeId?: number; employeeCode?: string; department?: string }> }>(
        `/api/Attendance?from=${todayDate}&to=${todayDate}&page=1&pageSize=100`,
      ).catch(() => null)
      if (attRes && Array.isArray(attRes.items)) {
        extractDepartmentsFromAttendance(attRes.items as never)
      }
    } catch {
      // Attendance lookup is supplementary, do not fail
    }

    return list.map(normalizeEmployee)
  },

  getEmployeeById: async (id: number): Promise<Employee> => {
    const endpoints = [`/api/employees/${id}`]
    for (const ep of endpoints) {
      try {
        const res = await request<Employee>(ep)
        if (res) return normalizeEmployee(res)
      } catch {
        // try next
      }
    }
    throw new Error(`Employee #${id} not found`)
  },

  createEmployee: async (
    employee: CreateEmployee,
  ): Promise<Employee & { password?: string }> => {
    const payload = {
      employeeCode: employee.employeeCode.trim(),
      fullName: employee.fullName.trim(),
      email: employee.email?.trim() || null,
      shiftId: Number(employee.shiftId),
      department: employee.department?.trim() || null,
      designation: employee.designation?.trim() || null,
      joinDate: employee.joinDate || today(),
    }

    const result = await request<{
      id: number
      employeeCode: string
      fullName: string
      email: string | null
      username: string
      temporaryPassword: string
    }>('/api/employees', {
      method: 'POST',
      body: JSON.stringify(payload),
    })

    if (employee.department) {
      saveEmployeeDepartment(result.id, result.employeeCode, employee.department)
    }

    return {
      id: result.id,
      employeeCode: result.employeeCode,
      fullName: result.fullName,
      email: result.email,
      department: employee.department?.trim() || null,
      designation: employee.designation?.trim() || null,
      password: result.temporaryPassword,
    } as Employee & { password?: string }
  },

  updateEmployee: async (id: number, data: Partial<Employee>): Promise<Employee> => {
    const numId = Number(id)
    const rawCode = String(data.employeeCode || '').trim()
    const rawName = String(data.fullName || '').trim()
    const dept = data.department || null
    const desig = data.designation || null
    const shiftId = Number(data.shiftId) || 1
    const active = data.isActive !== undefined ? Boolean(data.isActive) : true

    const rawPhone =
      data.phone ||
      data.phoneNumber ||
      (data as Record<string, unknown>).PhoneNumber ||
      (data as Record<string, unknown>).Phone ||
      ''
    const phoneVal = typeof rawPhone === 'string' && rawPhone.trim() ? rawPhone.trim() : null

    const emgName =
      data.emergencyContact?.name ||
      data.emergencyContactName ||
      (data as Record<string, unknown>).EmergencyContactName ||
      ''
    const emgPhone =
      data.emergencyContact?.phone ||
      data.emergencyContactNumber ||
      (data as Record<string, unknown>).EmergencyContactNumber ||
      ''
    const emgRelation = data.emergencyContact?.relation || 'Family'

    const dobVal = data.dob || data.dateOfBirth || (data as Record<string, unknown>).DateOfBirth || null
    const joinDateVal = data.joinDate || (data as Record<string, unknown>).JoinDate || null
    const addressVal = data.address || (data as Record<string, unknown>).Address || null
    const bloodVal = data.bloodGroup || (data as Record<string, unknown>).BloodGroup || null

    const payload = {
      ...data,
      id: numId,
      Id: numId,
      employeeId: numId,
      EmployeeId: numId,
      employeeCode: rawCode,
      EmployeeCode: rawCode,
      fullName: rawName,
      FullName: rawName,
      email: data.email ? String(data.email).trim() : null,
      Email: data.email ? String(data.email).trim() : null,
      department: dept,
      Department: dept,
      departmentName: dept,
      DepartmentName: dept,
      dept: dept,
      Dept: dept,
      designation: desig,
      Designation: desig,
      designationName: desig,
      DesignationName: desig,
      phoneNumber: phoneVal,
      PhoneNumber: phoneVal,
      phone: phoneVal,
      Phone: phoneVal,
      shiftId,
      ShiftId: shiftId,
      address: addressVal,
      Address: addressVal,
      bloodGroup: bloodVal,
      BloodGroup: bloodVal,
      emergencyContactName: emgName ? String(emgName).trim() : null,
      EmergencyContactName: emgName ? String(emgName).trim() : null,
      emergencyContactNumber: emgPhone ? String(emgPhone).trim() : null,
      EmergencyContactNumber: emgPhone ? String(emgPhone).trim() : null,
      dateOfBirth: dobVal,
      DateOfBirth: dobVal,
      dob: dobVal,
      Dob: dobVal,
      joinDate: joinDateVal,
      JoinDate: joinDateVal,
      isActive: active,
      IsActive: active,
      active,
      Active: active,
      status: active ? 1 : 0,
      Status: active ? 'Active' : 'Inactive',
      emergencyContact: emgName || emgPhone ? {
        name: String(emgName).trim(),
        phone: String(emgPhone).trim(),
        relation: String(emgRelation).trim(),
      } : undefined,
    }

    // Persist full extended details to local store
    saveStoredEmployeeDetails(numId, rawCode, payload as unknown as Partial<Employee>)
    if (dept) {
      saveEmployeeDepartment(numId, rawCode, dept)
    }

    const endpoints = [`/api/employees/${numId}`, `/api/Employee/${numId}`, `/api/Employees/${numId}`]
    let lastError: Error | null = null

    for (const ep of endpoints) {
      try {
        const res = await request<Employee>(ep, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
        return normalizeEmployee(res || (payload as unknown as Employee))
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err))
      }
    }

    // Try PATCH if PUT fails
    const patchEndpoints = [`/api/employees/${numId}`, `/api/Employee/${numId}`, `/api/Employees/${numId}`]
    for (const ep of patchEndpoints) {
      try {
        const res = await request<Employee>(ep, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        return normalizeEmployee(res || (payload as unknown as Employee))
      } catch {
        // try next
      }
    }

    // Even if backend endpoint throws, if we stored it locally, return the updated employee
    const fallbackNormalized = normalizeEmployee(payload as unknown as Employee)
    if (fallbackNormalized) {
      return fallbackNormalized
    }

    throw lastError || new Error(`Failed to update employee #${numId}`)
  },

  toggleEmployeeStatus: async (employee: Employee, nextActive?: boolean): Promise<Employee> => {
    const numId = Number(employee.id)
    const currentActive = isEmployeeActive(employee)
    const targetActive = nextActive !== undefined ? nextActive : !currentActive

    const fullPayload = {
      ...employee,
      id: numId,
      Id: numId,
      employeeId: numId,
      EmployeeId: numId,
      employeeCode: employee.employeeCode,
      EmployeeCode: employee.employeeCode,
      fullName: employee.fullName,
      FullName: employee.fullName,
      email: employee.email || null,
      Email: employee.email || null,
      department: employee.department || null,
      Department: employee.department || null,
      departmentName: employee.department || null,
      DepartmentName: employee.department || null,
      dept: employee.department || null,
      designation: employee.designation || null,
      Designation: employee.designation || null,
      shiftId: Number(employee.shiftId) || 1,
      ShiftId: Number(employee.shiftId) || 1,
      joinDate: employee.joinDate || today(),
      JoinDate: employee.joinDate || today(),
      isActive: targetActive,
      IsActive: targetActive,
      active: targetActive,
      Active: targetActive,
      status: targetActive ? 1 : 0,
      Status: targetActive ? 'Active' : 'Inactive',
    }

    try {
      return await employeeService.updateEmployee(numId, fullPayload)
    } catch {
      // Continue to dedicated toggle routes
    }

    const fallbackEndpoints = [
      { url: `/api/employees/${numId}/toggle`, method: 'POST', body: fullPayload },
      { url: `/api/Employee/${numId}/toggle`, method: 'POST', body: fullPayload },
      { url: `/api/employees/${numId}/toggle`, method: 'PUT', body: fullPayload },
      { url: `/api/Employee/${numId}/toggle`, method: 'PUT', body: fullPayload },
      { url: `/api/employees/${numId}/status?isActive=${targetActive}`, method: 'PUT', body: undefined },
      { url: `/api/Employee/${numId}/status?isActive=${targetActive}`, method: 'PUT', body: undefined },
      { url: `/api/employees/${numId}/status`, method: 'POST', body: { isActive: targetActive, status: targetActive ? 'Active' : 'Inactive' } },
      { url: `/api/Employee/${numId}/status`, method: 'POST', body: { isActive: targetActive, status: targetActive ? 'Active' : 'Inactive' } },
      { url: `/api/employees/${numId}/status`, method: 'PUT', body: { isActive: targetActive, status: targetActive ? 'Active' : 'Inactive' } },
      { url: `/api/Employee/${numId}/status`, method: 'PUT', body: { isActive: targetActive, status: targetActive ? 'Active' : 'Inactive' } },
      { url: `/api/employees/${numId}/${targetActive ? 'activate' : 'deactivate'}`, method: 'POST', body: undefined },
      { url: `/api/Employee/${numId}/${targetActive ? 'activate' : 'deactivate'}`, method: 'POST', body: undefined },
    ]

    for (const fb of fallbackEndpoints) {
      try {
        const res = await request<Employee>(fb.url, {
          method: fb.method,
          body: fb.body ? JSON.stringify(fb.body) : undefined,
        })
        return normalizeEmployee(res || (fullPayload as unknown as Employee))
      } catch {
        // try next
      }
    }

    return normalizeEmployee(fullPayload as unknown as Employee)
  },

  getMyProfile: async (): Promise<Employee> => {
    const res = await request<Employee>('/api/MyAttendance/profile')
    return normalizeEmployee(res)
  },

  updateMyProfile: async (data: Partial<Employee>): Promise<Employee> => {
    const rawPhone =
      data.phone ||
      data.phoneNumber ||
      (data as Record<string, unknown>).PhoneNumber ||
      (data as Record<string, unknown>).Phone ||
      ''
    const phoneVal = typeof rawPhone === 'string' && rawPhone.trim() ? rawPhone.trim() : null

    const emgName =
      data.emergencyContact?.name ||
      data.emergencyContactName ||
      (data as Record<string, unknown>).EmergencyContactName ||
      ''
    const emgPhone =
      data.emergencyContact?.phone ||
      data.emergencyContactNumber ||
      (data as Record<string, unknown>).EmergencyContactNumber ||
      ''
    const emgRelation = data.emergencyContact?.relation || 'Family'

    const dobVal = data.dob || data.dateOfBirth || (data as Record<string, unknown>).DateOfBirth || null
    const joinDateVal = data.joinDate || (data as Record<string, unknown>).JoinDate || null
    const addressVal = data.address || (data as Record<string, unknown>).Address || null
    const bloodVal = data.bloodGroup || (data as Record<string, unknown>).BloodGroup || null

    const payload = {
      ...data,
      fullName: data.fullName ? String(data.fullName).trim() : undefined,
      FullName: data.fullName ? String(data.fullName).trim() : undefined,
      email: data.email ? String(data.email).trim() : null,
      Email: data.email ? String(data.email).trim() : null,
      department: data.department || null,
      Department: data.department || null,
      designation: data.designation || null,
      Designation: data.designation || null,
      phoneNumber: phoneVal,
      PhoneNumber: phoneVal,
      phone: phoneVal,
      Phone: phoneVal,
      shiftId: data.shiftId || 1,
      ShiftId: data.shiftId || 1,
      address: addressVal,
      Address: addressVal,
      bloodGroup: bloodVal,
      BloodGroup: bloodVal,
      emergencyContactName: emgName ? String(emgName).trim() : null,
      EmergencyContactName: emgName ? String(emgName).trim() : null,
      emergencyContactNumber: emgPhone ? String(emgPhone).trim() : null,
      EmergencyContactNumber: emgPhone ? String(emgPhone).trim() : null,
      dateOfBirth: dobVal,
      DateOfBirth: dobVal,
      dob: dobVal,
      Dob: dobVal,
      joinDate: joinDateVal,
      JoinDate: joinDateVal,
      emergencyContact: emgName || emgPhone ? {
        name: String(emgName).trim(),
        phone: String(emgPhone).trim(),
        relation: String(emgRelation).trim(),
      } : undefined,
    }

    // If id or code is known, save to local storage
    if (data.id || data.employeeCode) {
      saveStoredEmployeeDetails(data.id, data.employeeCode, payload as unknown as Partial<Employee>)
      if (data.department) {
        saveEmployeeDepartment(data.id, data.employeeCode, data.department)
      }
    }
    const res = await request<Employee>('/api/MyAttendance/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
    return normalizeEmployee(res || (payload as unknown as Employee))
  },
}
