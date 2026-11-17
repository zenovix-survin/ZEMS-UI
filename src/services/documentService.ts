import type {
  DocumentTypeDto,
  AssignDocumentDto,
  DocumentRequirement,
  User,
} from '../types/index.ts'
import { request, getToken, API_BASE_URL, unpackList } from './httpClient.ts'
import { today } from '../utils/formatters.ts'
import { resolveDepartment } from '../utils/employeeHelpers.ts'
import { employeeService } from './employeeService.ts'
import {
  getDocumentTypesFromStore,
  saveDocumentTypesToStore,
  addDocumentTypeToStore,
  normalizeDocumentRequirement,
  getDocumentsFromStore,
  addDocumentToStore,
  updateDocumentUploadInStore,
  mergeDocumentsIntoStore,
} from './storage/documentsStore.ts'

export const documentService = {
  getDocumentTypes: async (): Promise<DocumentTypeDto[]> => {
    const endpoints = [
      '/api/Document/types',
    ]

    for (const ep of endpoints) {
      try {
        const res = await request<unknown>(ep)
        const list = unpackList<unknown>(res)
        if (list.length > 0) {
          const normalized: DocumentTypeDto[] = list.map((item) => {
            if (typeof item === 'string') {
              return { name: item, description: null }
            }
            const rec = (item || {}) as Record<string, unknown>
            return {
              id: Number(rec.id || rec.Id || rec.documentTypeId || rec.DocumentTypeId || 0),
              name: String(rec.name || rec.Name || rec.title || rec.Title || 'Document'),
              description: (rec.description || rec.Description || null) as string | null,
            }
          })
          saveDocumentTypesToStore(normalized)
          return normalized
        }
      } catch {
        // try next endpoint
      }
    }

    return getDocumentTypesFromStore()
  },

  createDocumentType: async (
    name: string,
    description: string | null = null,
  ): Promise<DocumentTypeDto> => {
    const cleanName = name.trim()
    const payload = {
      name: cleanName,
      Name: cleanName,
      description: description ?? null,
      Description: description ?? null,
    }

    let created: DocumentTypeDto | null = null
    const endpoints = [
      '/api/Document/types'
    ]

    for (const ep of endpoints) {
      try {
        const res = await request<unknown>(ep, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        if (res && typeof res === 'object') {
          const rec = res as Record<string, unknown>
          created = {
            id: Number(rec.id || rec.Id || rec.documentTypeId || rec.DocumentTypeId || Date.now()),
            name: String(rec.name || rec.Name || cleanName),
            description: (rec.description || rec.Description || description || null) as string | null,
          }
          break
        }
      } catch {
        // try next
      }
    }

    if (!created) {
      created = {
        id: Date.now(),
        name: cleanName,
        description: description ?? null,
      }
    }

    addDocumentTypeToStore(created)
    return created
  },

  assignDocuments: async (dto: AssignDocumentDto): Promise<DocumentRequirement[]> => {
    let empIds: number[] = []
    const rawEmp = dto.employeeIds ?? dto.employeeId
    if (Array.isArray(rawEmp)) {
      empIds = rawEmp.map(Number).filter((n) => !Number.isNaN(n) && n > 0)
    } else if (rawEmp !== undefined && rawEmp !== null) {
      empIds = [Number(rawEmp)]
    }

    let docTypeIds: number[] = []
    const rawType = dto.documentTypeIds ?? dto.documentTypeId
    if (Array.isArray(rawType)) {
      docTypeIds = rawType.map(Number).filter((n) => !Number.isNaN(n) && n > 0)
    } else if (rawType !== undefined && rawType !== null) {
      docTypeIds = [Number(rawType)]
    }

    const payload = {
      EmployeeId: empIds,
      DocumentTypeId: docTypeIds,
    }

    let assignedItems: DocumentRequirement[] = []
    let lastError: Error | null = null

    try {
      const res = await request<unknown>('/api/Document/assign', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      const list = unpackList<unknown>(res)
      if (list.length > 0) {
        assignedItems = list.map((item) => normalizeDocumentRequirement(item))
      } else if (res && typeof res === 'object') {
        const rec = res as Record<string, unknown>
        if (rec.id || rec.requirementId) {
          assignedItems = [normalizeDocumentRequirement(res)]
        }
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err))
    }

    if (lastError) {
      throw lastError
    }

    const employees = await employeeService.getEmployees().catch(() => [])
    const createdFallbackItems: DocumentRequirement[] = []

    for (const empId of empIds) {
      const emp = employees.find((e) => e.id === empId)
      for (let i = 0; i < dto.documentNames.length; i++) {
        const docName = dto.documentNames[i]
        const dtId = docTypeIds[i] ?? null
        const item: DocumentRequirement = {
          id: Date.now() + Math.floor(Math.random() * 100000),
          requirementId: Date.now() + Math.floor(Math.random() * 100000),
          employeeId: empId,
          employeeCode: emp?.employeeCode || `EMP${empId}`,
          employeeName: emp?.fullName || `Employee #${empId}`,
          department: emp ? resolveDepartment(emp) : 'General',
          documentName: docName,
          documentType: docName,
          description: dto.description || '',
          maxSizeInMb: dto.maxSizeInMb || 5,
          status: 'Pending',
          fileName: null,
          fileUrl: null,
          fileSize: null,
          fileType: null,
          assignedOn: today(),
          createdAt: new Date().toISOString(),
          uploadedOn: null,
          remarks: dtId ? `typeId:${dtId}` : null,
        }
        createdFallbackItems.push(item)
        addDocumentToStore(item)
      }
    }

    if (assignedItems.length > 0) {
      mergeDocumentsIntoStore(assignedItems)
      return assignedItems
    }
    return createdFallbackItems
  },

  getMyDocuments: async (): Promise<DocumentRequirement[]> => {
    const endpoints = ['/api/Document/my-docs']

    for (const ep of endpoints) {
      try {
        const res = await request<unknown>(ep)
        const list = unpackList<unknown>(res)
        if (list.length > 0) {
          const normalized = list.map((item) => normalizeDocumentRequirement(item))
          mergeDocumentsIntoStore(normalized)
          return normalized
        }
      } catch {
        // try next
      }
    }

    const savedUserStr = localStorage.getItem('zenovix_auth_user')
    const currentUserId = savedUserStr ? (JSON.parse(savedUserStr) as User).id : null
    const all = getDocumentsFromStore()
    if (currentUserId) {
      const filtered = all.filter((d) => Number(d.employeeId) === Number(currentUserId))
      if (filtered.length > 0) return filtered
    }
    return all
  },

  
uploadDocument: async (
  _requirementId: number,
  file: File,
  extraDetails?: {
    employeeId?: number
    employeeName?: string
    employeeCode?: string
    department?: string | null
    documentName?: string
    documentTypeId?: number
  },
): Promise<unknown> => {
  const employeeId = extraDetails?.employeeId
  const documentTypeId = extraDetails?.documentTypeId

  if (!employeeId || employeeId <= 0) {
    throw new Error('Employee ID is missing.')
  }

  if (!documentTypeId || documentTypeId <= 0) {
    throw new Error('Document type ID is missing.')
  }

  const token = getToken()
  const formData = new FormData()

  formData.append('files', file)
  formData.append('documentTypeIds', String(documentTypeId))

  const headers: Record<string, string> = {}

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const response = await fetch(
    `${API_BASE_URL}/api/Document/profile-upload`,
    {
      method: 'POST',
      headers,
      body: formData,
    },
  )

  if (!response.ok) {
    let errorMessage = `HTTP ${response.status} ${response.statusText}`

    try {
      const errorData = await response.json()
      errorMessage =
        errorData.message || errorData.error || errorMessage
    } catch {
      // Keep HTTP error message
    }

    throw new Error(errorMessage)
  }

  const result = await response.json()

  updateDocumentUploadInStore(
    employeeId,
    file,
    extraDetails,
  )

  return result
 },


  getAdminDocuments: async (): Promise<DocumentRequirement[]> => {
    const employees = await employeeService.getEmployees().catch(() => [])
    const endpoints = [
      '/api/Document/admin'
    ]

    let serverList: DocumentRequirement[] = []
    for (const ep of endpoints) {
      try {
        const res = await request<unknown>(ep)
        const list = unpackList<unknown>(res)
        if (list.length > 0) {
          serverList = list.map((item) => normalizeDocumentRequirement(item, employees))
          mergeDocumentsIntoStore(serverList)
          break
        }
      } catch {
        // try next
      }
    }

    const stored = getDocumentsFromStore()
    const map = new Map<number, DocumentRequirement>()
    serverList.forEach((d) => map.set(d.id, d))
    stored.forEach((s) => {
      const existing = map.get(s.id)
      if (existing) {
        if (s.fileName && !existing.fileName) {
          map.set(s.id, {
            ...existing,
            fileName: s.fileName,
            fileSize: s.fileSize,
            fileType: s.fileType,
            status: 'Uploaded',
            uploadedOn: s.uploadedOn || existing.uploadedOn,
          })
        }
      } else {
        map.set(s.id, s)
      }
    })

    const finalDocs = Array.from(map.values()).map((item) => normalizeDocumentRequirement(item, employees))
    return finalDocs.length > 0 ? finalDocs : stored.map((item) => normalizeDocumentRequirement(item, employees))
  },

  downloadDocument: async (requirementId: number, suggestedFileName?: string): Promise<Blob> => {
    const token = getToken()
    const headers: Record<string, string> = {}
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const endpoints = [
      `${API_BASE_URL}/api/Document/${requirementId}/download`
    ]

    for (const ep of endpoints) {
      try {
        const response = await fetch(ep, { method: 'GET', headers })
        if (response.ok) {
          const blob = await response.blob()
          let filename = suggestedFileName || `document-${requirementId}`
          const disposition = response.headers.get('content-disposition')
          if (disposition && disposition.indexOf('attachment') !== -1) {
            const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/
            const matches = filenameRegex.exec(disposition)
            if (matches != null && matches[1]) {
              filename = matches[1].replace(/['"]/g, '').trim()
            }
          }

          const blobUrl = window.URL.createObjectURL(blob)
          const a = document.createElement('a')
          a.href = blobUrl
          a.download = filename
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          window.URL.revokeObjectURL(blobUrl)
          return blob
        }
      } catch {
        // try next endpoint
      }
    }

    const doc = getDocumentsFromStore().find((d) => d.id === requirementId || d.requirementId === requirementId)
    const mockContent = `Document: ${doc?.documentName || 'Document'}\nEmployee: ${doc?.employeeName || 'N/A'} (${doc?.employeeCode || ''})\nUploaded File: ${doc?.fileName || 'document.pdf'}\nUploaded Date: ${doc?.uploadedOn || today()}\nStatus: ${doc?.status || 'Uploaded'}`
    const blob = new Blob([mockContent], { type: 'text/plain;charset=utf-8' })
    const filename = doc?.fileName || suggestedFileName || `document-${requirementId}.txt`
    const blobUrl = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = blobUrl
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(blobUrl)
    return blob
  },
}
