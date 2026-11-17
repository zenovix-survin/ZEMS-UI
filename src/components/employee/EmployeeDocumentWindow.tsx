
import React, { useEffect, useRef, useState } from 'react'
import type { User, DocumentRequirement } from '../../types/index.ts'
import { api } from '../../services/api.ts'
import {
  DocumentIcon,
  UploadIcon,
  AlertCircleIcon,
  FileTextIcon,
} from '../common/Icons.tsx'

interface EmployeeDocumentWindowProps {
  user: User
  onUpdated?: () => void
}

export function EmployeeDocumentWindow({
  user: _user,
  onUpdated,
}: EmployeeDocumentWindowProps) {
  const [documents, setDocuments] = useState<DocumentRequirement[]>([])
  const [loading, setLoading] = useState(true)
  const [uploadingId, setUploadingId] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [selectedFiles, setSelectedFiles] = useState<Record<number, File>>({})
  const [fileErrors, setFileErrors] = useState<Record<number, string>>({})
  const fileInputsRef = useRef<Record<number, HTMLInputElement | null>>({})

  const loadDocuments = async () => {
    setLoading(true)
    setError('')

    try {
      const docs = await api.getMyDocuments()

      // Only display documents that are not uploaded.
      setDocuments(
        docs.filter((doc) => doc.status?.toLowerCase() !== 'uploaded'),
      )
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load your requested documents.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadDocuments()
  }, [])

  const handleFileChange = (
    req: DocumentRequirement,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0]
    if (!file) return

    const maxMb = req.maxSizeInMb || 5
    const maxBytes = maxMb * 1024 * 1024

    if (file.size > maxBytes) {
      setFileErrors((prev) => ({
        ...prev,
        [req.id]: `File exceeds the maximum size of ${maxMb} MB.`,
      }))

      setSelectedFiles((prev) => {
        const next = { ...prev }
        delete next[req.id]
        return next
      })

      e.target.value = ''
      return
    }

    // Allow only PDF, JPG, and PNG files.
    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
    ]

    if (!allowedTypes.includes(file.type)) {
      setFileErrors((prev) => ({
        ...prev,
        [req.id]: 'Only PDF, JPG, and PNG files are accepted.',
      }))
      setSelectedFiles((prev) => {
        const next = { ...prev }
        delete next[req.id]
        return next
      })
      e.target.value = ''
      return
    }

    setFileErrors((prev) => {
      const next = { ...prev }
      delete next[req.id]
      return next
    })

    setSelectedFiles((prev) => ({
      ...prev,
      [req.id]: file,
    }))
  }

  const handleUploadSubmit = async (req: DocumentRequirement) => {
    const file = selectedFiles[req.id]

    if (!file) {
      setFileErrors((prev) => ({
        ...prev,
        [req.id]: 'Please select a file to upload.',
      }))
      return
    }

    setUploadingId(req.id)
    setError('')

    try {
      await api.uploadDocument(req.id, file)

      // Remove the document immediately after a successful API response.
      setDocuments((prev) => prev.filter((doc) => doc.id !== req.id))

      setSelectedFiles((prev) => {
        const next = { ...prev }
        delete next[req.id]
        return next
      })

      setFileErrors((prev) => {
        const next = { ...prev }
        delete next[req.id]
        return next
      })

      if (fileInputsRef.current[req.id]) {
        fileInputsRef.current[req.id]!.value = ''
      }

      onUpdated?.()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Document upload failed.',
      )
    } finally {
      setUploadingId(null)
    }
  }

  if (loading) {
    return (
      <section className="panel doc-window-panel">
        <div className="panel-heading">Loading requested documents...</div>
      </section>
    )
  }

  // Do not show uploaded documents or an empty document window.
  if (documents.length === 0) {
    return error ? (
      <section className="panel doc-window-panel">
        <div className="alert error">
          <AlertCircleIcon size={16} />
          <span>{error}</span>
          <button type="button" onClick={() => void loadDocuments()}>
            Retry
          </button>
        </div>
      </section>
    ) : null
  }

  return (
    <section className="panel doc-window-panel">
      <div className="panel-heading doc-window-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="doc-window-icon-badge">
            <DocumentIcon size={20} />
          </div>

          <div>
            <h2 style={{ margin: 0, fontSize: 16 }}>
              Requested Documents
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: 12, color: '#64748b' }}>
              Upload the requested files within the accepted size limit.
            </p>
          </div>
        </div>

        <span className="badge late">
          {documents.length} Pending
        </span>
      </div>

      <div className="doc-window-body">
        {error && (
          <div className="alert error" style={{ marginBottom: 12 }}>
            <AlertCircleIcon size={16} />
            <span>{error}</span>
            <button type="button" onClick={() => setError('')}>
              Dismiss
            </button>
          </div>
        )}

        <div className="doc-cards-grid">
          {documents.map((req) => {
            const selectedFile = selectedFiles[req.id]
            const fileErr = fileErrors[req.id]
            const isSubmitting = uploadingId === req.id
            const maxMb = req.maxSizeInMb || 5

            return (
              <div key={req.id} className="doc-item-card pending">
                <div className="doc-item-header">
                  <div className="doc-item-title-box">
                    <FileTextIcon size={18} className="doc-file-icon" />
                    <div>
                      <strong className="doc-item-title">
                        {req.documentName}
                      </strong>
                      {req.description && (
                        <div className="doc-item-desc">
                          {req.description}
                        </div>
                      )}
                    </div>
                  </div>

                  <span className="badge late">
                    Upload Required
                  </span>
                </div>

                <div className="doc-item-specs">
                  <span>
                    <strong>Accepted Limit:</strong> Max {maxMb} MB
                    {' '}(PDF, JPG, PNG)
                  </span>
                </div>

                <div className="doc-upload-form" style={{ marginTop: 10 }}>
                  <div className="doc-file-input-wrapper">
                    <input
                      ref={(el) => {
                        fileInputsRef.current[req.id] = el
                      }}
                      type="file"
                      id={`doc-input-${req.id}`}
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={(e) => handleFileChange(req, e)}
                      style={{ display: 'none' }}
                    />

                    {!selectedFile ? (
                      <label
                        htmlFor={`doc-input-${req.id}`}
                        className="doc-browse-label"
                      >
                        <UploadIcon size={15} />
                        <span>Choose file to upload...</span>
                      </label>
                    ) : (
                      <div className="doc-selected-file">
                        <div
                          className="doc-selected-name"
                          title={selectedFile.name}
                        >
                          {selectedFile.name}
                          {' '}({(selectedFile.size / (1024 * 1024)).toFixed(2)} MB)
                        </div>

                        <button
                          type="button"
                          className="doc-clear-btn"
                          onClick={() => {
                            setSelectedFiles((prev) => {
                              const next = { ...prev }
                              delete next[req.id]
                              return next
                            })

                            if (fileInputsRef.current[req.id]) {
                              fileInputsRef.current[req.id]!.value = ''
                            }
                          }}
                          title="Remove selected file"
                        >
                          ✕
                        </button>
                      </div>
                    )}

                    {selectedFile && (
                      <button
                        type="button"
                        className="primary doc-submit-btn"
                        onClick={() => void handleUploadSubmit(req)}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? 'Uploading...' : 'Submit Upload'}
                      </button>
                    )}
                  </div>

                  {fileErr && (
                    <div className="doc-field-error">
                      <AlertCircleIcon size={13} />
                      <span>{fileErr}</span>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
