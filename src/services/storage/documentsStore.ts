import type { DocumentTypeDto, DocumentRequirement, Employee } from '../../types/index.ts'
import { resolveDepartment } from '../../utils/employeeHelpers.ts'

const DOCUMENTS_STORAGE_KEY = 'zenovix_global_documents'
const DOCUMENT_TYPES_STORAGE_KEY = 'zenovix_global_document_types'

export const DEFAULT_DOC_TYPES: DocumentTypeDto[] = [
  { id: 1, name: 'PanCard', description: null },
  { id: 2, name: 'Aadhaar Card', description: null },
  // { id: 3, name: 'Passport / Voter ID', description: null },
  // { id: 4, name: 'Educational Certificates', description: null },
  // { id: 5, name: 'Relieving Letter', description: null },
  // { id: 6, name: 'Experience Certificate', description: null },
  // { id: 7, name: 'Salary Slips', description: null },
  // { id: 8, name: 'Bank Passbook / Cancelled Cheque', description: null },
  // { id: 9, name: 'Passport Size Photograph', description: null },
  // { id: 10, name: 'Signed Offer Letter', description: null },
]

export function getDocumentTypesFromStore(): DocumentTypeDto[] {
  try {
    const raw = localStorage.getItem(DOCUMENT_TYPES_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // ignore
  }
  return DEFAULT_DOC_TYPES
}

export function saveDocumentTypesToStore(types: DocumentTypeDto[]): void {
  try {
    localStorage.setItem(DOCUMENT_TYPES_STORAGE_KEY, JSON.stringify(types))
  } catch {
    // ignore
  }
}

export function addDocumentTypeToStore(type: DocumentTypeDto): void {
  const current = getDocumentTypesFromStore()
  const exists = current.some((t) => t.name.toLowerCase() === type.name.toLowerCase())
  if (!exists) {
    current.unshift(type)
    saveDocumentTypesToStore(current)
  }
}

export function normalizeDocumentRequirement(
  raw: unknown,
  employees: Employee[] = [],
): DocumentRequirement {
  const r = (raw || {}) as Record<string, unknown>
  const idVal = Number(
    r.id ||
      r.Id ||
      r.requirementId ||
      r.RequirementId ||
      r.documentRequirementId ||
      r.DocumentRequirementId ||
      r.docId ||
      r.DocId ||
      0,
  )

  const empId = Number(r.employeeId || r.EmployeeId || r.empId || r.EmpId || 0)
  const matchedEmp = employees.find((e) => Number(e.id) === empId)

  let rawDocName =
    r.documentName ||
    r.DocumentName ||
    r.documentTypeName ||
    r.DocumentTypeName ||
    r.name ||
    r.Name ||
    r.title ||
    r.Title ||
    r.docName ||
    r.DocName ||
    r.type ||
    r.Type

  if (!rawDocName && r.documentType && typeof r.documentType === 'object') {
    const dt = r.documentType as Record<string, unknown>
    rawDocName = dt.name || dt.Name || dt.title || dt.Title
  }
  if (!rawDocName && r.DocumentType && typeof r.DocumentType === 'object') {
    const dt = r.DocumentType as Record<string, unknown>
    rawDocName = dt.name || dt.Name || dt.title || dt.Title
  }
  if (!rawDocName) {
    rawDocName = 'Document'
  }

  const assigned = (
    r.assignedOn ||
    r.AssignedOn ||
    r.assignedAtUtc ||
    r.AssignedAtUtc ||
    r.assignedAt ||
    r.AssignedAt ||
    r.assignedDate ||
    r.AssignedDate ||
    r.createdAt ||
    r.CreatedAt ||
    r.createdOn ||
    r.CreatedOn
  ) as string | undefined

  const uploaded = (
    r.uploadedOn ||
    r.UploadedOn ||
    r.uploadedAtUtc ||
    r.UploadedAtUtc ||
    r.uploadedAt ||
    r.UploadedAt ||
    r.uploadDate ||
    r.UploadDate ||
    r.updatedAt ||
    r.UpdatedAt ||
    r.uploadedDate ||
    r.UploadedDate
  ) as string | undefined

  const fileName = (
    r.fileName ||
    r.FileName ||
    r.originalFileName ||
    r.OriginalFileName ||
    r.filePath ||
    r.FilePath ||
    r.file ||
    r.File ||
    null
  ) as string | null

  // Determine status accurately
  let statusStr = 'Pending'
  const rawStatus = r.status !== undefined ? r.status : r.Status
  const isUploadedBool = Boolean(r.isUploaded || r.IsUploaded || r.hasUploaded || r.HasUploaded)

  if (fileName || isUploadedBool) {
    statusStr = 'Uploaded'
  } else if (rawStatus !== undefined && rawStatus !== null) {
    if (typeof rawStatus === 'number') {
      if (rawStatus === 1) statusStr = 'Uploaded'
      else if (rawStatus === 2) statusStr = 'Approved'
      else if (rawStatus === 3) statusStr = 'Rejected'
      else statusStr = 'Pending'
    } else if (typeof rawStatus === 'string') {
      const s = rawStatus.trim().toLowerCase()
      if (
        s === '1' ||
        s === 'uploaded' ||
        s === 'submitted' ||
        s === 'complete' ||
        s === 'completed'
      ) {
        statusStr = 'Uploaded'
      } else if (s === '2' || s === 'approved') {
        statusStr = 'Approved'
      } else if (s === '3' || s === 'rejected') {
        statusStr = 'Rejected'
      } else {
        statusStr = 'Pending'
      }
    }
  }

  const empName = String(
    r.employeeName ||
      r.EmployeeName ||
      r.empName ||
      r.EmpName ||
      r.fullName ||
      r.FullName ||
      matchedEmp?.fullName ||
      (empId ? `Employee #${empId}` : 'Unknown Employee'),
  )

  const empCode = String(
    r.employeeCode ||
      r.EmployeeCode ||
      r.empCode ||
      r.EmpCode ||
      matchedEmp?.employeeCode ||
      (empId ? `EMP${empId}` : ''),
  )

  const dept = (
    r.department ||
    r.Department ||
    (matchedEmp ? resolveDepartment(matchedEmp) : null) ||
    null
  ) as string | null

  // Parse documentTypeId from server response (key field for type-based matching)
  const docTypeId = r.documentTypeId || r.DocumentTypeId || r.docTypeId || r.DocTypeId
  const normalizedDocTypeId = docTypeId ? Number(docTypeId) : null

  return {
    id: idVal,
    requirementId: idVal,
    documentTypeId: normalizedDocTypeId || undefined,
    employeeId: empId,
    employeeCode: empCode,
    employeeName: empName,
    department: dept,
    documentName: String(rawDocName),
    documentType: (r.documentType || r.DocumentType || r.type || r.Type) as string | undefined,
    description: (r.description || r.Description || r.notes || r.Notes || r.remarks || r.Remarks || '') as string,
    maxSizeInMb: Number(r.maxSizeInMb || r.MaxSizeInMb || r.maxSize || r.MaxSize || 5),
    status: statusStr,
    fileName: fileName,
    fileUrl: (r.fileUrl || r.FileUrl || null) as string | null,
    fileSize: r.fileSize || r.FileSize ? Number(r.fileSize || r.FileSize) : null,
    fileType: (r.fileType || r.FileType || r.contentType || r.ContentType || null) as string | null,
    uploadedOn: uploaded || null,
    assignedOn: assigned || null,
    createdAt: (r.createdAt || r.CreatedAt || assigned || null) as string | null,
    updatedAt: (r.updatedAt || r.UpdatedAt || uploaded || null) as string | null,
    remarks: (r.remarks || r.Remarks || null) as string | null,
  }
}

export function getDocumentsFromStore(): DocumentRequirement[] {
  try {
    const raw = localStorage.getItem(DOCUMENTS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // ignore
  }
  return []
}

export function saveDocumentsToStore(docs: DocumentRequirement[]): void {
  try {
    localStorage.setItem(DOCUMENTS_STORAGE_KEY, JSON.stringify(docs))
  } catch {
    // ignore
  }
}

export function addDocumentToStore(doc: DocumentRequirement): void {
  const current = getDocumentsFromStore()
  current.unshift(doc)
  saveDocumentsToStore(current)
}

export function updateDocumentUploadInStore(
  requirementId: number,
  file: File,
  extraDetails?: {
    employeeId?: number
    employeeName?: string
    employeeCode?: string
    department?: string | null
    documentName?: string
  },
): void {
  const current = getDocumentsFromStore()
  const idx = current.findIndex((d) => d.id === requirementId || d.requirementId === requirementId)
  if (idx !== -1) {
    current[idx] = {
      ...current[idx],
      status: 'Uploaded',
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type || 'application/octet-stream',
      uploadedOn: new Date().toISOString(),
      ...(extraDetails?.employeeName ? { employeeName: extraDetails.employeeName } : {}),
      ...(extraDetails?.employeeCode ? { employeeCode: extraDetails.employeeCode } : {}),
      ...(extraDetails?.department ? { department: extraDetails.department } : {}),
      ...(extraDetails?.documentName ? { documentName: extraDetails.documentName } : {}),
    }
    saveDocumentsToStore(current)
  } else {
    const newDoc: DocumentRequirement = {
      id: requirementId,
      requirementId: requirementId,
      employeeId: extraDetails?.employeeId || 1,
      employeeName: extraDetails?.employeeName || 'Employee',
      employeeCode: extraDetails?.employeeCode || `EMP${extraDetails?.employeeId || 1}`,
      department: extraDetails?.department || 'General',
      documentName: extraDetails?.documentName || 'Verification Document',
      documentType: extraDetails?.documentName || 'Verification Document',
      status: 'Uploaded',
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type || 'application/octet-stream',
      uploadedOn: new Date().toISOString(),
      assignedOn: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    }
    current.unshift(newDoc)
    saveDocumentsToStore(current)
  }
}

export function mergeDocumentsIntoStore(incoming: DocumentRequirement[]): void {
  const current = getDocumentsFromStore()
  const map = new Map<number, DocumentRequirement>()
  current.forEach((d) => map.set(d.id, d))
  incoming.forEach((inc) => {
    const existing = map.get(inc.id)
    if (existing && existing.fileName && !inc.fileName) {
      map.set(inc.id, {
        ...inc,
        fileName: existing.fileName,
        fileSize: existing.fileSize,
        fileType: existing.fileType,
        fileUrl: existing.fileUrl || inc.fileUrl,
        uploadedOn: existing.uploadedOn || inc.uploadedOn,
        status: 'Uploaded',
      })
    } else {
      map.set(inc.id, inc)
    }
  })
  saveDocumentsToStore(Array.from(map.values()))
}
