import React, { useEffect, useState, useMemo } from 'react'
import type { Employee, DocumentRequirement, DocumentTypeDto } from '../../types/index.ts'
import { api, formatDate, resolveDepartment } from '../../services/api.ts'
import {
  DocumentIcon,
  DownloadIcon,
  PlusIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  CloseIcon,
  FileTextIcon,
} from '../common/Icons.tsx'

interface AdminDocumentManagementProps {
  employees: Employee[]
}

function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function AdminDocumentManagement({ employees }: AdminDocumentManagementProps) {
  const [documents, setDocuments] = useState<DocumentRequirement[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Filters for Main Table
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'All' | 'Pending' | 'Uploaded'>('All')
  const [selectedDeptFilter, setSelectedDeptFilter] = useState('All')

  // Assignment Modal State
  const [showAssignModal, setShowAssignModal] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Document Types from Backend (GET /api/Document/types & POST /api/Document/types)
  const [docTypes, setDocTypes] = useState<DocumentTypeDto[]>([])
  const [loadingDocTypes, setLoadingDocTypes] = useState(false)
  const [selectedDocs, setSelectedDocs] = useState<DocumentTypeDto[]>([])
  const [customDocInput, setCustomDocInput] = useState('')
  const [dropdownSelectedDoc, setDropdownSelectedDoc] = useState('')
  const [addingType, setAddingType] = useState(false)

  // Employee Selection State
  const [selectedEmpIds, setSelectedEmpIds] = useState<number[]>([])
  const [empSearch, setEmpSearch] = useState('')
  const [assignDeptFilter, setAssignDeptFilter] = useState('All')

  // Extra Options
  const [notes, setNotes] = useState('')
  const [maxSizeMb, setMaxSizeMb] = useState<number>(5)
  const [dueDate, setDueDate] = useState('')

  // Downloading State
  const [downloadingId, setDownloadingId] = useState<number | null>(null)

  // Load document requirements list
  const loadDocuments = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.getAdminDocuments()
      setDocuments(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load requested documents list')
    } finally {
      setLoading(false)
    }
  }

  // Load document types from GET /api/Document/types
  const loadDocTypes = async () => {
    setLoadingDocTypes(true)
    try {
      const types = await api.getDocumentTypes()
      setDocTypes(types)
    } catch {
      // fallback handled inside api.getDocumentTypes
    } finally {
      setLoadingDocTypes(false)
    }
  }

  useEffect(() => {
    void loadDocuments()
    void loadDocTypes()
  }, [])

  // Unique Departments List
  const departments = useMemo(() => {
    const set = new Set<string>()
    employees.forEach((e) => {
      const d = resolveDepartment(e)
      if (d && d !== '—') set.add(d)
    })
    return Array.from(set).sort()
  }, [employees])

  // Filtered Employees in Assignment Modal
  const filteredEmployeesForAssign = useMemo(() => {
    return employees.filter((emp) => {
      const matchesSearch =
        emp.fullName.toLowerCase().includes(empSearch.toLowerCase()) ||
        emp.employeeCode.toLowerCase().includes(empSearch.toLowerCase())
      const dept = resolveDepartment(emp)
      const matchesDept = assignDeptFilter === 'All' || dept === assignDeptFilter
      return matchesSearch && matchesDept
    })
  }, [employees, empSearch, assignDeptFilter])

  // Filtered Documents in Main Table
  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      const term = searchTerm.toLowerCase().trim()
      const matchesSearch =
        !term ||
        doc.documentName.toLowerCase().includes(term) ||
        (doc.employeeName || '').toLowerCase().includes(term) ||
        (doc.employeeCode || '').toLowerCase().includes(term) ||
        (doc.department || '').toLowerCase().includes(term)

      const isUp = doc.status.toLowerCase() === 'uploaded'
      const matchesStatus =
        statusFilter === 'All' ||
        (statusFilter === 'Pending' && !isUp) ||
        (statusFilter === 'Uploaded' && isUp)

      const matchesDept =
        selectedDeptFilter === 'All' ||
        (doc.department || '').toLowerCase() === selectedDeptFilter.toLowerCase()

      return matchesSearch && matchesStatus && matchesDept
    })
  }, [documents, searchTerm, statusFilter, selectedDeptFilter])

  // Accurate Metrics / Counters
  const stats = useMemo(() => {
    const total = documents.length
    const uploaded = documents.filter((d) => d.status.toLowerCase() === 'uploaded').length
    const pending = total - uploaded
    const uniqueEmployees = new Set(documents.map((d) => d.employeeId).filter((id) => id > 0)).size
    return { total, uploaded, pending, uniqueEmployees }
  }, [documents])

  // Add Document from Dropdown
  const handleSelectFromDropdown = (docName: string) => {
    if (!docName) return
    const matched = docTypes.find((dt) => dt.name.toLowerCase() === docName.toLowerCase())
    const itemToAdd: DocumentTypeDto = matched || { name: docName, description: null }

    if (!selectedDocs.some((d) => d.name.toLowerCase() === itemToAdd.name.toLowerCase())) {
      setSelectedDocs((prev) => [...prev, itemToAdd])
    }
    setDropdownSelectedDoc('')
  }

  // Add Custom Document on the fly (POST /api/Document/types)
  const handleAddCustomDocument = async () => {
    const trimmed = customDocInput.trim()
    if (!trimmed) return

    setAddingType(true)
    setError('')
    try {
      const created = await api.createDocumentType(trimmed, null)
      // Add to available types list
      setDocTypes((prev) => {
        const exists = prev.some((t) => t.name.toLowerCase() === created.name.toLowerCase())
        return exists ? prev : [created, ...prev]
      })
      // Add to selected list
      if (!selectedDocs.some((d) => d.name.toLowerCase() === created.name.toLowerCase())) {
        setSelectedDocs((prev) => [...prev, created])
      }
      setCustomDocInput('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add document type')
    } finally {
      setAddingType(false)
    }
  }

  // Remove Selected Document
  const handleRemoveDoc = (docName: string) => {
    setSelectedDocs((prev) => prev.filter((d) => d.name !== docName))
  }

  // Toggle Employee Selection
  const toggleEmployeeSelection = (empId: number) => {
    setSelectedEmpIds((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId],
    )
  }

  // Select / Deselect All Filtered Employees
  const handleSelectAllFiltered = () => {
    const filteredIds = filteredEmployeesForAssign.map((e) => e.id)
    const allSelected = filteredIds.every((id) => selectedEmpIds.includes(id))

    if (allSelected) {
      setSelectedEmpIds((prev) => prev.filter((id) => !filteredIds.includes(id)))
    } else {
      setSelectedEmpIds((prev) => Array.from(new Set([...prev, ...filteredIds])))
    }
  }

  // Submit Document Assignment
  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (selectedDocs.length === 0) {
      setError('Please select at least one document to request.')
      return
    }
    if (selectedEmpIds.length === 0) {
      setError('Please select at least one employee.')
      return
    }

    setSubmitting(true)
    setError('')
    setSuccess('')

    try {
      const docNames = selectedDocs.map((d) => d.name)

      // Resolve IDs: prefer the id on the selected doc, fallback to match by name in docTypes
      const docTypeIds = selectedDocs.map((d) => {
        if (typeof d.id === 'number' && d.id > 0) return d.id
        const matched = docTypes.find((t) => t.name.toLowerCase() === d.name.toLowerCase())
        return matched?.id && matched.id > 0 ? matched.id : 0
      }).filter((id): id is number => id > 0)

      if (docTypeIds.length === 0) {
        setError('Could not resolve document type IDs. Please re-select from the dropdown and try again.')
        setSubmitting(false)
        return
      }

      await api.assignDocuments({
        employeeIds: selectedEmpIds,
        documentNames: docNames,
        documentTypeIds: docTypeIds,
        description: notes.trim(),
        maxSizeInMb: maxSizeMb,
        dueDate: dueDate || undefined,
      })

      setSuccess(
        `Successfully requested ${selectedDocs.length} document(s) from ${selectedEmpIds.length} employee(s).`,
      )
      setShowAssignModal(false)
      // Reset form
      setSelectedDocs([])
      setSelectedEmpIds([])
      setNotes('')
      setDueDate('')

      // Reload admin documents list to immediately reflect updated counts and status
      await loadDocuments()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign documents')
    } finally {
      setSubmitting(false)
    }
  }

  // Download Document (Admin downloads employee uploaded document)
  const handleDownload = async (req: DocumentRequirement) => {
    setDownloadingId(req.id)
    setError('')
    try {
      await api.downloadDocument(req.id, req.fileName || `${req.documentName}.pdf`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download document')
    } finally {
      setDownloadingId(null)
    }
  }

  return (
    <div className="section-container">
      {/* Top Banner / Alerts */}
      {success && (
        <div className="alert success">
          <CheckCircleIcon size={16} />
          <span>{success}</span>
          <button type="button" onClick={() => setSuccess('')}>Dismiss</button>
        </div>
      )}

      {error && (
        <div className="alert error">
          <AlertCircleIcon size={16} />
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}>Dismiss</button>
        </div>
      )}

      {/* Overview & Quick Stats */}
      <div className="welcome" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2>Document Management & Verification</h2>
          <p>Request compliance documents from employees, track upload status, and download submitted files.</p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            className="secondary"
            onClick={() => void loadDocuments()}
            disabled={loading}
          >
            {loading ? 'Refreshing...' : '↻ Refresh Records'}
          </button>
          <button
            type="button"
            className="primary"
            onClick={() => {
              setShowAssignModal(true)
              setError('')
              setSuccess('')
              void loadDocTypes()
            }}
          >
            <PlusIcon size={16} style={{ marginRight: '6px' }} />
            Request Documents from Employees
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="stats">
        <div className="stat-card">
          <span>Total Requests</span>
          <strong>{stats.total}</strong>
          <small>Document assignments</small>
        </div>
        <div className="stat-card">
          <span>Uploaded</span>
          <strong style={{ color: '#16845b' }}>{stats.uploaded}</strong>
          <small>Ready for review</small>
        </div>
        <div className="stat-card">
          <span>Pending Upload</span>
          <strong style={{ color: '#b86b09' }}>{stats.pending}</strong>
          <small>Awaiting employee action</small>
        </div>
        <div className="stat-card">
          <span>Employees Covered</span>
          <strong style={{ color: '#102b50' }}>{stats.uniqueEmployees}</strong>
          <small>Total Employees Submitted</small>
        </div>
      </div>

      {/* Main Records Table Panel */}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>
              <DocumentIcon size={18} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
              Requested & Uploaded Documents
            </h2>
            <p>Showing {filteredDocuments.length} document request(s) asked so far</p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <span className="badge gray" style={{ fontSize: '12px' }}>
              Pending: {stats.pending} | Uploaded: {stats.uploaded}
            </span>
          </div>
        </div>

        {/* Filters Bar */}
        <div className="filters" style={{ flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end' }}>
          <label style={{ minWidth: '220px', flex: 1 }}>
            Search by Employee or Document
            <input
              type="text"
              placeholder="Search employee name, code, document..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </label>

          <label style={{ minWidth: '150px' }}>
            Status
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Pending' | 'Uploaded')}
            >
              <option value="All">All Statuses</option>
              <option value="Pending">Pending Upload</option>
              <option value="Uploaded">Uploaded</option>
            </select>
          </label>

          <label style={{ minWidth: '170px' }}>
            Department
            <select
              value={selectedDeptFilter}
              onChange={(e) => setSelectedDeptFilter(e.target.value)}
            >
              <option value="All">All Departments</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </label>

          {(searchTerm || statusFilter !== 'All' || selectedDeptFilter !== 'All') && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setSearchTerm('')
                setStatusFilter('All')
                setSelectedDeptFilter('All')
              }}
              style={{ alignSelf: 'flex-end' }}
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Table Content */}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>EMPLOYEE</th>
                <th>DOCUMENT NAME</th>
                <th>DEPARTMENT</th>
                <th>STATUS</th>
                <th>ASSIGNED ON</th>
                <th>UPLOADED FILE / DETAILS</th>
                <th style={{ textAlign: 'center' }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={7} className="empty">
                    Loading requested documents...
                  </td>
                </tr>
              )}

              {!loading && filteredDocuments.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty">
                    <div style={{ padding: '24px 0' }}>
                      <DocumentIcon size={32} style={{ color: '#94a3b8', marginBottom: '8px' }} />
                      <p style={{ margin: '0 0 12px', fontWeight: 600 }}>No document requests found.</p>
                      <button
                        type="button"
                        className="primary"
                        onClick={() => setShowAssignModal(true)}
                      >
                        + Request Documents from Employees
                      </button>
                    </div>
                  </td>
                </tr>
              )}

              {!loading &&
                filteredDocuments.map((doc) => {
                  const isUploaded = doc.status.toLowerCase() === 'uploaded'
                  const isDownloading = downloadingId === doc.id

                  return (
                    <tr key={doc.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div
                            style={{
                              width: '32px',
                              height: '32px',
                              borderRadius: '50%',
                              background: '#3b82f6',
                              color: '#fff',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '12px',
                              fontWeight: 700,
                              flexShrink: 0,
                            }}
                          >
                            {(doc.employeeName || 'E')
                              .split(' ')
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join('')
                              .toUpperCase()}
                          </div>
                          <div>
                            <strong>{doc.employeeName || 'Unknown Employee'}</strong>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>
                              {doc.employeeCode || `ID: ${doc.employeeId}`}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <FileTextIcon size={16} style={{ color: '#475569', flexShrink: 0 }} />
                          <div>
                            <strong>{doc.documentName}</strong>
                            {doc.description && (
                              <div style={{ fontSize: '11px', color: '#64748b' }}>{doc.description}</div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className="dept-tag">{doc.department || 'General'}</span>
                      </td>

                      <td>
                        {isUploaded ? (
                          <span className="badge green" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CheckCircleIcon size={12} />
                            Uploaded
                          </span>
                        ) : (
                          <span className="badge late">Pending Upload</span>
                        )}
                      </td>

                      <td>{doc.assignedOn ? formatDate(doc.assignedOn) : '—'}</td>

                      <td>
                        {isUploaded ? (
                          <div>
                            <div style={{ fontWeight: 600, fontSize: '13px', color: '#166534' }} title={doc.fileName || 'Document'}>
                              📎 {doc.fileName || 'File Attached'}
                            </div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>
                              {formatFileSize(doc.fileSize)}
                              {doc.uploadedOn && ` · ${new Date(doc.uploadedOn).toLocaleDateString('en-IN')}`}
                            </div>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '12px' }}>
                            Awaiting upload (Max {doc.maxSizeInMb || 5}MB)
                          </span>
                        )}
                      </td>

                      <td style={{ textAlign: 'center' }}>
                        {isUploaded ? (
                          <button
                            type="button"
                            className="secondary"
                            style={{
                              padding: '5px 12px',
                              fontSize: '12px',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              background: '#eff6ff',
                              borderColor: '#93c5fd',
                              color: '#1d4ed8',
                              fontWeight: 600,
                            }}
                            onClick={() => void handleDownload(doc)}
                            disabled={isDownloading}
                            title="Download uploaded document file"
                          >
                            <DownloadIcon size={14} />
                            <span>{isDownloading ? 'Downloading...' : 'Download'}</span>
                          </button>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '11.5px', fontStyle: 'italic' }}>
                            Awaiting Employee Upload
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ============================================================
          ASSIGN DOCUMENTS MODAL
          ============================================================ */}
      {showAssignModal && (
        <div className="modal-backdrop">
          <div className="modal-content doc-assign-modal" style={{ maxWidth: '820px' }}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <DocumentIcon size={20} />
                  Request Documents from Employees
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
                  Select documents from the list (or add new on the fly), pick employees, and send request.
                </p>
              </div>
              <button
                type="button"
                className="close-btn"
                onClick={() => setShowAssignModal(false)}
                disabled={submitting}
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="doc-assign-form">
              {/* STEP 1: Select Documents */}
              <div className="doc-modal-step">
                <div className="doc-step-header">
                  <span className="doc-step-num">1</span>
                  <div>
                    <h4>Select Documents to Request</h4>
                    <small>Choose from dropdown (connected to /api/Document/types) or add new on the fly</small>
                  </div>
                </div>

                <div className="doc-selection-controls">
                  <div style={{ display: 'flex', gap: '8px', flex: 1, minWidth: '280px' }}>
                    <select
                      value={dropdownSelectedDoc}
                      onChange={(e) => {
                        setDropdownSelectedDoc(e.target.value)
                        handleSelectFromDropdown(e.target.value)
                      }}
                      className="doc-select-dropdown"
                      disabled={loadingDocTypes}
                    >
                      <option value="">
                        {loadingDocTypes ? 'Loading document types...' : '-- Choose document from list --'}
                      </option>
                      {docTypes.map((dt) => (
                        <option
                          key={dt.id ?? dt.name}
                          value={dt.name}
                          disabled={selectedDocs.some(
                            (d) => d.name.toLowerCase() === dt.name.toLowerCase(),
                          )}
                        >
                          {dt.name}{' '}
                          {selectedDocs.some((d) => d.name.toLowerCase() === dt.name.toLowerCase())
                            ? '✓ (Selected)'
                            : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Add New Custom Document */}
                  <div className="doc-add-custom-box">
                    <input
                      type="text"
                      placeholder="Add other document (e.g. PanCard, Form 16)..."
                      value={customDocInput}
                      onChange={(e) => setCustomDocInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          void handleAddCustomDocument()
                        }
                      }}
                      disabled={addingType}
                    />
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => void handleAddCustomDocument()}
                      disabled={!customDocInput.trim() || addingType}
                    >
                      {addingType ? 'Adding...' : '+ Add'}
                    </button>
                  </div>
                </div>

                {/* Selected Documents Chips */}
                <div className="doc-chips-wrapper">
                  <div style={{ fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px' }}>
                    Selected Documents ({selectedDocs.length}):
                  </div>
                  {selectedDocs.length === 0 ? (
                    <div className="doc-chips-empty">
                      No documents selected yet. Choose from the dropdown or add a custom document name above.
                    </div>
                  ) : (
                    <div className="doc-chips-container">
                      {selectedDocs.map((doc) => (
                        <span key={doc.id ?? doc.name} className="doc-chip">
                          <FileTextIcon size={14} />
                          <span>{doc.name}</span>
                          <button
                            type="button"
                            className="doc-chip-remove"
                            onClick={() => handleRemoveDoc(doc.name)}
                            title={`Remove ${doc.name}`}
                          >
                            ✕
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* STEP 2: Select Employees */}
              <div className="doc-modal-step">
                <div className="doc-step-header">
                  <span className="doc-step-num">2</span>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <div>
                      <h4>Select Target Employees</h4>
                      <small>Choose personnel required to upload these documents</small>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <span className="badge blue" style={{ fontSize: '12px' }}>
                        {selectedEmpIds.length} of {employees.length} Selected
                      </span>
                      <button
                        type="button"
                        className="secondary"
                        style={{ padding: '3px 8px', fontSize: '11px' }}
                        onClick={handleSelectAllFiltered}
                      >
                        {filteredEmployeesForAssign.length > 0 &&
                        filteredEmployeesForAssign.every((e) => selectedEmpIds.includes(e.id))
                          ? 'Deselect Filtered'
                          : 'Select Filtered'}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Filters for Employee List */}
                <div className="doc-emp-filters">
                  <input
                    type="text"
                    placeholder="Search employee name or code..."
                    value={empSearch}
                    onChange={(e) => setEmpSearch(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <select
                    value={assignDeptFilter}
                    onChange={(e) => setAssignDeptFilter(e.target.value)}
                    style={{ minWidth: '150px' }}
                  >
                    <option value="All">All Departments</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Employee Checkbox List */}
                <div className="doc-emp-list-box">
                  {filteredEmployeesForAssign.length === 0 ? (
                    <div style={{ padding: '16px', textAlign: 'center', color: '#94a3b8' }}>
                      No employees match your search.
                    </div>
                  ) : (
                    filteredEmployeesForAssign.map((emp) => {
                      const isChecked = selectedEmpIds.includes(emp.id)
                      const dept = resolveDepartment(emp)
                      return (
                        <label
                          key={emp.id}
                          className={`doc-emp-item ${isChecked ? 'selected' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleEmployeeSelection(emp.id)}
                          />
                          <div className="doc-emp-info">
                            <strong>{emp.fullName}</strong>
                            <div className="doc-emp-sub">
                              <span>{emp.employeeCode}</span>
                              {dept !== '—' && <span> · {dept}</span>}
                              {emp.designation && <span> · {emp.designation}</span>}
                            </div>
                          </div>
                        </label>
                      )
                    })
                  )}
                </div>
              </div>

              {/* STEP 3: Specifications & Instructions */}
              <div className="doc-modal-step">
                <div className="doc-step-header">
                  <span className="doc-step-num">3</span>
                  <div>
                    <h4>Upload Specifications & Instructions</h4>
                    <small>Set accepted file size limit, notes, and optional deadline</small>
                  </div>
                </div>

                <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
                  <div className="form-group">
                    <label>Accepted Max File Size</label>
                    <select
                      value={maxSizeMb}
                      onChange={(e) => setMaxSizeMb(Number(e.target.value))}
                    >
                      <option value={2}>2 MB</option>
                      <option value={5}>5 MB (Recommended)</option>
                      <option value={10}>10 MB</option>
                      <option value={15}>15 MB</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>Due Date (Optional)</label>
                    <input
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group" style={{ marginTop: '10px' }}>
                  <label>Instructions / Remarks for Employees</label>
                  <input
                    type="text"
                    placeholder="e.g. Please upload clear scanned color copies in PDF or image format..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>

              {/* Summary Banner */}
              <div className="doc-assign-summary">
                <span>Summary:</span>
                <strong>
                  {selectedDocs.length} document(s) × {selectedEmpIds.length} employee(s) ={' '}
                  {selectedDocs.length * selectedEmpIds.length} total upload request(s)
                </strong>
              </div>

              <div className="form-actions" style={{ marginTop: '16px' }}>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setShowAssignModal(false)}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary"
                  disabled={submitting || selectedDocs.length === 0 || selectedEmpIds.length === 0}
                >
                  {submitting ? 'Sending Requests...' : 'Send Document Requests'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
