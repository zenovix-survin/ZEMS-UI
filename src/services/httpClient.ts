export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7001'

export function getToken(): string | null {
  return localStorage.getItem('zenovix_token')
}

export function setToken(token: string): void {
  localStorage.setItem('zenovix_token', token)
}

export function clearToken(): void {
  localStorage.removeItem('zenovix_token')
}

// Helper to decode JWT payload safely
export function decodeJwt(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.')
    if (parts.length < 2) return null
    const base64Url = parts[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join(''),
    )
    return JSON.parse(jsonPayload) as Record<string, unknown>
  } catch {
    return null
  }
}

export async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string>),
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  })

  if (!response.ok) {
    let errorMsg = `HTTP Error ${response.status}: ${response.statusText}`
    try {
      const errData = await response.json()
      if (typeof errData === 'string') {
        errorMsg = errData
      } else if (errData && typeof errData === 'object') {
        if (errData.message && typeof errData.message === 'string') {
          errorMsg = errData.message
        } else if (errData.title && typeof errData.title === 'string') {
          if (errData.errors && typeof errData.errors === 'object') {
            const errorList = Object.values(errData.errors)
              .flat()
              .filter(Boolean)
              .join(', ')
            errorMsg = errorList ? `${errData.title}: ${errorList}` : errData.title
          } else {
            errorMsg = errData.title
          }
        }
      }
    } catch {
      try {
        const text = await response.text()
        if (text) errorMsg = text
      } catch {
        // use default errorMsg
      }
    }
    throw new Error(errorMsg)
  }

  const contentType = response.headers.get('content-type')
  if (contentType && contentType.includes('application/json')) {
    const data = await response.json()
    return data as T
  }

  const text = await response.text()
  return text as unknown as T
}

export function unpackList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[]
  if (!res || typeof res !== 'object') return []
  const obj = res as Record<string, unknown>
  const candidateKeys = [
    'items',
    'data',
    'values',
    'leaves',
    'requests',
    'holidays',
    'shifts',
    'employees',
    'punches',
    'documents',
    'result',
  ]
  for (const k of candidateKeys) {
    if (Array.isArray(obj[k])) return obj[k] as T[]
  }
  return []
}
