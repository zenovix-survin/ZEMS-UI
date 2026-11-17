import type { User, UserRole } from '../types/index.ts'
import { request, setToken, decodeJwt } from './httpClient.ts'

export interface RawLoginResponse {
  token?: string
  tokenType?: string
  role?: string
  roles?: string[]
  username?: string
  userName?: string
  email?: string
  fullName?: string
  employeeCode?: string
  employeeId?: number
  id?: number
  user?: {
    id?: number
    employeeId?: number
    employeeCode?: string
    username?: string
    userName?: string
    fullName?: string
    email?: string
    role?: string
    department?: string
    designation?: string
  }
}

export const authService = {
  login: async (username: string, password: string): Promise<User> => {
    const clean = username.trim()
    const payload = {
      username: clean,
      userName: clean,
      employeeCode: clean,
      email: clean,
      password,
      Username: clean,
      UserName: clean,
      EmployeeCode: clean,
      Email: clean,
      Password: password,
    }

    const res = await request<RawLoginResponse>('/api/Auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })

    if (!res) {
      throw new Error('Authentication server did not return response data.')
    }

    // Save token if received
    const jwtToken = res.token
    if (jwtToken) {
      setToken(jwtToken)
    }

    // Decode JWT claims if present
    const claims = jwtToken ? decodeJwt(jwtToken) : null

    // Determine Role
    const rawRole =
      res.role ||
      (Array.isArray(res.roles) ? res.roles[0] : null) ||
      res.user?.role ||
      (claims?.['role'] as string) ||
      (claims?.['http://schemas.microsoft.com/ws/2008/06/identity/claims/role'] as string) ||
      (claims?.['roles'] as string) ||
      ''

    const normalizedRole: UserRole =
      rawRole.toLowerCase().includes('admin') ? 'admin' : 'employee'

    // Extract user metadata
    const userObj = res.user
    const nameFromClaims =
      (claims?.['name'] as string) ||
      (claims?.['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] as string) ||
      (claims?.['unique_name'] as string)

    const resolvedUsername =
      res.username ||
      res.userName ||
      userObj?.username ||
      userObj?.userName ||
      nameFromClaims ||
      username

    const resolvedFullName =
      res.fullName ||
      userObj?.fullName ||
      nameFromClaims ||
      resolvedUsername

    const resolvedEmail =
      res.email ||
      userObj?.email ||
      (claims?.['email'] as string) ||
      (claims?.['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] as string) ||
      ''

    const resolvedCode =
      res.employeeCode ||
      userObj?.employeeCode ||
      (claims?.['employeeCode'] as string) ||
      (claims?.['EmployeeCode'] as string) ||
      resolvedUsername

    const resolvedId =
      res.employeeId ||
      res.id ||
      userObj?.employeeId ||
      userObj?.id ||
      Number(claims?.['nameid'] || claims?.['sub'] || 1) ||
      1

    return {
      id: resolvedId,
      employeeCode: resolvedCode,
      fullName: resolvedFullName,
      email: resolvedEmail,
      role: normalizedRole,
      department: userObj?.department,
      designation: userObj?.designation,
    }
  },
}
