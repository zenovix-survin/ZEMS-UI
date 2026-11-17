import { useEffect, useState } from 'react'
import type { Employee, Shift, User, DocumentTypeDto, DocumentRequirement } from '../../types/index.ts'
import {
  api,
  isEmployeeActive,
  resolveShiftName,
  resolveDepartment,
  resolveDesignation,
  feedbackService,
  addDocumentToStore,
} from '../../services/api.ts'
import {
  ProfileIcon,
  BriefcaseIcon,
  MailIcon,
  PhoneIcon,
  ShieldIcon,
  EditIcon,
  CheckCircleIcon,
  CloseIcon,
  MapPinIcon,
  CalendarIcon,
  DocumentIcon,
  UploadIcon,
  AlertCircleIcon,
} from '../common/Icons.tsx'

interface EmployeeProfileProps {
  user: User
}

export interface SelectedDocItem {
  id: string
  name: string
  typeId?: number
  file: File | null
  fileError?: string
}

export function EmployeeProfile({ user }: EmployeeProfileProps) {
  const [employee, setEmployee] = useState<Employee | null>(null)
  const [shifts, setShifts] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [showEditModal, setShowEditModal] = useState(false)
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)

  // Document Upload State (Multi-Document Tag-Based & Mandatory before update)
  const [docTypes, setDocTypes] = useState<DocumentTypeDto[]>([])
  const [selectedDocItems, setSelectedDocItems] = useState<SelectedDocItem[]>([])
  // const [dropdownDocChoice, setDropdownDocChoice] = useState('')
  // const [customDocInput, setCustomDocInput] = useState('')
  // const [isAddingCustom, setIsAddingCustom] = useState(false)
  const [docFileError, setDocFileError] = useState('')
  const [myDocs, setMyDocs] = useState<DocumentRequirement[]>([])

  // Comprehensive Form State for all 13 fields
  const [fullName, setFullName] = useState('')
  const [dob, setDob] = useState('')
  const [bloodGroup, setBloodGroup] = useState('')
  const [phone, setPhone] = useState('')
  const [address, setAddress] = useState('')
  const [employeeCode, setEmployeeCode] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState('')
  const [designation, setDesignation] = useState('')
  const [shiftId, setShiftId] = useState<number>(1)
  const [emergencyName, setEmergencyName] = useState('')
  const [emergencyRelation, setEmergencyRelation] = useState('')
  const [emergencyPhone, setEmergencyPhone] = useState('')

  // Confidential Employee Feedback Form State
  const [feedbackCategory, setFeedbackCategory] = useState<
    'Suggestion' | 'Appreciation' | 'Workplace & Facilities' | 'Grievance' | 'General'
  >('Suggestion')
  const [feedbackSubject, setFeedbackSubject] = useState('')
  const [feedbackMessage, setFeedbackMessage] = useState('')
  const [feedbackRating, setFeedbackRating] = useState<number>(5)
  const [submittingFeedback, setSubmittingFeedback] = useState(false)
  const [feedbackSuccess, setFeedbackSuccess] = useState('')
  const [feedbackError, setFeedbackError] = useState('')

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault()
    setFeedbackError('')
    if (!feedbackSubject.trim() || !feedbackMessage.trim()) {
      setFeedbackError('Please enter both a subject and your feedback message.')
      return
    }

    setSubmittingFeedback(true)
    try {
      await feedbackService.submitFeedback({
        // employeeId: feedbackAnonymous ? null : user.id,
        // employeeName: feedbackAnonymous ? undefined : (employee?.fullName || user.fullName),
        // employeeCode: feedbackAnonymous ? undefined : (employee?.employeeCode || user.employeeCode),
        // department: feedbackAnonymous ? undefined : (employee?.department || user.department),
        category: feedbackCategory,
        subject: feedbackSubject.trim(),
        message: feedbackMessage.trim(),
        rating: feedbackRating,
        isAnonymous: false
      })

      setFeedbackSuccess('✓ Thank you! Your feedback has been securely submitted directly to the Admin Dashboard.')
      setFeedbackSubject('')
      setFeedbackMessage('')
      setFeedbackRating(5)
      setTimeout(() => setFeedbackSuccess(''), 6000)
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Failed to submit feedback')
    } finally {
      setSubmittingFeedback(false)
    }
  }

  const populateFormFields = (profile: Employee) => {
    setFullName(profile.fullName || '')
    setDob(profile.dob || '')
    setBloodGroup(profile.bloodGroup || '')
    setPhone(profile.phone || '')
    setAddress(profile.address || '')
    setEmployeeCode(profile.employeeCode || `EMP${profile.id}`)
    setEmail(profile.email || '')
    const dept = resolveDepartment(profile)
    setDepartment(dept === '—' ? '' : dept)
    setDesignation(resolveDesignation(profile))
    setShiftId(profile.shiftId || 1)
    setEmergencyName(profile.emergencyContact?.name || '')
    setEmergencyRelation(profile.emergencyContact?.relation || '')
    setEmergencyPhone(profile.emergencyContact?.phone || '')
  }

  useEffect(() => {
    async function load() {
      setLoading(true)
      try {
        let profile: Employee | null = null
        try {
          profile = await api.getMyProfile()
        } catch {
          // If MyAttendance/profile is unavailable, load employee by id
          try {
            profile = await api.getEmployeeById(user.id)
          } catch {
            const list = await api.getEmployees()
            profile = list.find((e) => e.id === user.id) || null
          }
        }

        const [shiftsData, typesData, userDocs] = await Promise.all([
          api.getShifts().catch(() => []),
          api.getDocumentTypes().catch(() => []),
          api.getMyDocuments().catch(() => []),
        ])

        setShifts(Array.isArray(shiftsData) ? shiftsData : [])
        const cleanTypes = Array.isArray(typesData) && typesData.length > 0
          ? typesData
          : [
              { id: 1, name: 'PanCard', description: null },
              { id: 2, name: 'Aadhaar Card', description: null },
            ]
        setDocTypes(cleanTypes)
        setMyDocs(Array.isArray(userDocs) ? userDocs : [])

        // Directly populate all mandatory document upload slots without requiring dropdown selection
        setSelectedDocItems(
          cleanTypes.map((dt, idx) => ({
            id: `doc_${dt.id || idx + 1}_${dt.name}`,
            name: dt.name,
            typeId: dt.id,
            file: null,
          })),
        )

        if (profile) {
          setEmployee(profile)
          populateFormFields(profile)
        }
      } finally {
        setLoading(false)
      }
    }
    void load()
  }, [user.id])

  const handleOpenEditModal = () => {
    if (employee) {
      populateFormFields(employee)
    }
    setDocFileError('')
    // setCustomDocInput('')
    // setIsAddingCustom(false)
    // setDropdownDocChoice('')

    // Directly show all documents for mandatory submission (e.g. PanCard, Aadhaar Card)
    const targetTypes = docTypes.length > 0
      ? docTypes
      : [
          { id: 1, name: 'PanCard', description: null },
          { id: 2, name: 'Aadhaar Card', description: null },
        ]
    setSelectedDocItems(
      targetTypes.map((dt, idx) => ({
        id: `doc_${dt.id || idx + 1}_${dt.name}`,
        name: dt.name,
        typeId: dt.id,
        file: null,
      })),
    )
    setShowEditModal(true)
  }

  // const handleAddDocTag = (docName: string) => {
  //   if (!docName) return
  //   if (docName === 'custom') {
  //     setIsAddingCustom(true)
  //     setDropdownDocChoice('')
  //     return
  //   }

  //   const matched = docTypes.find(
  //     (t) => t.name.toLowerCase() === docName.toLowerCase() || String(t.id) === docName,
  //   )
  //   const typeName = matched ? matched.name : docName
  //   const typeId = matched?.id

  //   if (selectedDocItems.some((d) => d.name.toLowerCase() === typeName.toLowerCase())) {
  //     setDocFileError(`"${typeName}" is already added as a tag.`)
  //     setDropdownDocChoice('')
  //     return
  //   }

  //   setDocFileError('')
  //   setSelectedDocItems((prev) => [
  //     ...prev,
  //     {
  //       id: `doc_${Date.now()}_${Math.random()}`,
  //       name: typeName,
  //       typeId,
  //       file: null,
  //     },
  //   ])
  //   setDropdownDocChoice('')
  // }

  // const handleAddCustomDoc = async () => {
  //   const trimmed = customDocInput.trim()
  //   if (!trimmed) return

  //   if (selectedDocItems.some((d) => d.name.toLowerCase() === trimmed.toLowerCase())) {
  //     setDocFileError(`"${trimmed}" is already added as a tag.`)
  //     return
  //   }

  //   setDocFileError('')
  //   let typeId: number | undefined = undefined
  //   try {
  //     const created = await api.createDocumentType(trimmed)
  //     typeId = created.id
  //     setDocTypes((prev) => [created, ...prev])
  //   } catch {
  //     // fallback
  //   }

  //   setSelectedDocItems((prev) => [
  //     ...prev,
  //     {
  //       id: `doc_${Date.now()}_${Math.random()}`,
  //       name: trimmed,
  //       typeId,
  //       file: null,
  //     },
  //   ])
  //   setCustomDocInput('')
  //   setIsAddingCustom(false)
  // }

  

  const handleFileForTag = (id: string, file: File | null) => {
    setDocFileError('')
    if (!file) {
      setSelectedDocItems((prev) =>
        prev.map((d) => (d.id === id ? { ...d, file: null, fileError: undefined } : d)),
      )
      return
    }

    const maxMb = 5
    const maxBytes = maxMb * 1024 * 1024
    if (file.size > maxBytes) {
      setSelectedDocItems((prev) =>
        prev.map((d) =>
          d.id === id
            ? { ...d, file: null, fileError: `File exceeds maximum size of ${maxMb} MB` }
            : d,
        ),
      )
      return
    }

    const allowedTypes = [
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/jpg',
      'image/webp',
    ]

    if (!allowedTypes.includes(file.type.toLowerCase()) && !file.name.match(/\.(pdf|jpg|jpeg|png|webp)$/i)) {
      setSelectedDocItems((prev) =>
        prev.map((d) =>
          d.id === id
            ? { ...d, file: null, fileError: 'Only PDF, JPG, and PNG files are accepted' }
            : d,
        ),
      )
      return
    }

    setSelectedDocItems((prev) =>
      prev.map((d) => (d.id === id ? { ...d, file, fileError: undefined } : d)),
    )
  }

  const handleSaveAllDetails = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!employee) return
    setDocFileError('')

    const normalizeDocName = (s: string) => (s || '').toLowerCase().replace(/[\s\-_]/g, '')

    // MANDATORY REQUIREMENT: All listed documents must either have a newly attached file
    // or have been previously uploaded on file
    if (selectedDocItems.length === 0) {
      setDocFileError('Document submission is mandatory.')
      return
    }

    const missingMandatoryDoc = selectedDocItems.find((doc) => {
      if (doc.file) return false
      const alreadyOnRecord = myDocs.some((md) => {
        const nameMatches = normalizeDocName(md.documentName) === normalizeDocName(doc.name)
        // Use documentTypeId (number) for accurate type-based matching — falls back to name match
        const typeMatches = doc.typeId && md.documentTypeId
          ? Number(md.documentTypeId) === Number(doc.typeId)
          : false
        const isUploaded = Boolean(
          md.fileName ||
          String(md.status || '').toLowerCase() === 'uploaded' ||
          String(md.status || '').toLowerCase() === 'approved',
        )
        return (nameMatches || typeMatches) && isUploaded
      })
      return !alreadyOnRecord
    })

    if (missingMandatoryDoc) {
      setDocFileError(`Document submission is mandatory. Please attach file for ${missingMandatoryDoc.name}.`)
      return
    }

    setSaving(true)
    try {
      // 1. Upload each newly selected document file to backend (no assign API call needed on employee side)
      const freshDocs = await api.getMyDocuments().catch(() => myDocs)

      for (const doc of selectedDocItems) {
        if (!doc.file) continue

        let typeId = doc.typeId
        if (!typeId) {
          const matched = docTypes.find(
            (t) => normalizeDocName(t.name) === normalizeDocName(doc.name),
          )
          if (matched) {
            typeId = matched.id
          }
        }

        const match = freshDocs.find((fd) => {
          return (
            normalizeDocName(fd.documentName) === normalizeDocName(doc.name) ||
            // Prefer documentTypeId number match — most reliable
            (typeId && fd.documentTypeId
              ? Number(fd.documentTypeId) === Number(typeId)
              : false)
          )
        })
        // If requirementId is 0 (unassigned on backend), pass 0 so backend creates the record
        const targetReqId = match ? Number(match.requirementId || match.id || 0) : 0

        // Upload the file to backend (throws if backend responds with error)
        await api.uploadDocument(targetReqId, doc.file, {
          employeeId: employee.id,
          employeeName: employee.fullName,
          employeeCode: employee.employeeCode,
          department: employee.department || 'General',
          documentName: doc.name,
          documentTypeId: typeId,
        })

        // Save record to local storage store so admin immediately sees it
        const savedId = targetReqId > 0 ? targetReqId : Date.now()
        addDocumentToStore({
          id: savedId,
          requirementId: savedId,
          employeeId: employee.id,
          employeeName: employee.fullName,
          employeeCode: employee.employeeCode,
          department: employee.department || 'General',
          documentName: doc.name,
          documentType: doc.name,
          status: 'Uploaded',
          fileName: doc.file.name,
          fileSize: doc.file.size,
          fileType: doc.file.type,
          uploadedOn: new Date().toISOString(),
          assignedOn: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        })
      }

      // 2. Save profile details with all 13 fields (supporting any valid email without restrictions)
      const payload: Partial<Employee> = {
        id: employee.id,
        fullName: fullName.trim(),
        dob: dob || undefined,
        dateOfBirth: dob || undefined,
        bloodGroup: bloodGroup.trim() || undefined,
        phone: phone.trim() || undefined,
        phoneNumber: phone.trim() || undefined,
        address: address.trim() || undefined,
        employeeCode: employeeCode.trim() || employee.employeeCode,
        email: email.trim() || null,
        department: department.trim() || null,
        designation: designation.trim() || null,
        shiftId: Number(shiftId) || employee.shiftId || 1,
        joinDate: employee.joinDate || undefined,
        emergencyContactName: emergencyName.trim() || 'Emergency Contact',
        emergencyContactNumber: emergencyPhone.trim(),
        emergencyContact: {
          name: emergencyName.trim() || 'Emergency Contact',
          relation: emergencyRelation.trim() || 'Family',
          phone: emergencyPhone.trim(),
        },
      }

      let updated: Employee
      try {
        updated = await api.updateEmployee(employee.id, payload)
      } catch {
        try {
          updated = await api.updateMyProfile(payload)
        } catch {
          updated = { ...employee, ...payload } as Employee
        }
      }

      const merged = { ...employee, ...updated, ...payload }
      setEmployee(merged)
      populateFormFields(merged)

      // Refresh documents list
      void api.getMyDocuments().then((docs) => setMyDocs(docs)).catch(() => {})

      const uploadedCount = selectedDocItems.filter((d) => d.file).length
      const alreadyOnRecordCount = selectedDocItems.filter((d) => !d.file).length
      const docMsg = uploadedCount > 0
        ? `${uploadedCount} document(s) uploaded`
        : alreadyOnRecordCount > 0
        ? 'all documents already on record'
        : 'documents saved'

      setDocFileError('')
      setSuccess(`Profile updated successfully! ${docMsg}.`)
      setShowEditModal(false)
      setTimeout(() => setSuccess(''), 5000)
    } catch (err) {
      setDocFileError(err instanceof Error ? err.message : 'Failed to update profile and upload document.')
    } finally {
      setSaving(false)
    }
  }

  if (loading || !employee) {
    return (
      <div className="section-container">
        <div className="empty-state-box">
          <p>Loading profile information...</p>
        </div>
      </div>
    )
  }

  const initials = (employee.fullName || employee.employeeCode || 'EM')
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const active = isEmployeeActive(employee)
  const displayDept = resolveDepartment(employee)
  const displayDesig = resolveDesignation(employee)
  const displayShiftName = resolveShiftName(employee, shifts)
  const matchedShift = shifts.find(
    (s) =>
      s.id === employee.shiftId ||
      (s as unknown as { shiftId?: number }).shiftId === employee.shiftId,
  )
  const displayShiftTime =
    employee.shiftTime ||
    (matchedShift?.startTime && matchedShift?.endTime
      ? `${matchedShift.startTime} – ${matchedShift.endTime}`
      : '')

  return (
    <div className="section-container">
      {/* Profile Header Banner */}
      <div className="profile-hero-card">
        <div className="profile-hero-content">
          <div className="profile-large-avatar">{initials}</div>
          <div className="profile-hero-meta">
            <div className="profile-title-row">
              <h2>{employee.fullName}</h2>
              <span className={`badge ${active ? 'green' : 'gray'}`}>
                {active ? 'Active Employee' : 'Inactive'}
              </span>
            </div>
            <p className="profile-designation">
              {displayDesig ? `${displayDesig} • ` : ''}
              {displayDept !== '—' ? displayDept : 'Department Not Assigned'}
            </p>
            <div className="profile-quick-tags">
              <span>Code: <strong>{employee.employeeCode}</strong></span>
              <span>Joined: <strong>{employee.joinDate || '2023-03-15'}</strong></span>
              <span>
                Shift: <strong>{displayShiftName}{displayShiftTime ? ` (${displayShiftTime})` : ''}</strong>
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          className="secondary edit-profile-btn"
          onClick={handleOpenEditModal}
        >
          <EditIcon size={16} />
          <span>Edit Profile Details</span>
        </button>
      </div>

      {success && (
        <div className="alert success">
          <CheckCircleIcon size={16} />
          <span>{success}</span>
          <button onClick={() => setSuccess('')}>Dismiss</button>
        </div>
      )}

      {/* Profile Information Cards Grid */}
      <div className="profile-grid">
        {/* 1. Personal Information */}
        <div className="panel profile-panel">
          <div className="panel-heading">
            <div>
              <h3>
                <ProfileIcon size={18} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                Personal Information
              </h3>
              <p>Basic personal information and identity</p>
            </div>
          </div>
          <div className="profile-fields-list">
            <div className="field-row">
              <span className="field-label">Full Name</span>
              <span className="field-value">{employee.fullName || '—'}</span>
            </div>
            <div className="field-row">
              <span className="field-label">Date of Birth</span>
              <span className="field-value" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                {employee.dob ? (
                  <>
                    <CalendarIcon size={14} style={{ color: '#64748b' }} />
                    {employee.dob}
                  </>
                ) : (
                  '—'
                )}
              </span>
            </div>
            <div className="field-row">
              <span className="field-label">Blood Group</span>
              <span className="field-value">
                {employee.bloodGroup ? (
                  <span className="badge red" style={{ background: '#fee2e2', color: '#b91c1c', fontWeight: 600 }}>
                    {employee.bloodGroup}
                  </span>
                ) : (
                  '—'
                )}
              </span>
            </div>
            <div className="field-row">
              <span className="field-label">Contact Phone</span>
              <span className="field-value">{employee.phone || '—'}</span>
            </div>
            <div className="field-row">
              <span className="field-label">Residential Address</span>
              <span className="field-value" style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                {employee.address ? (
                  <>
                    <MapPinIcon size={14} style={{ color: '#64748b' }} />
                    {employee.address}
                  </>
                ) : (
                  '—'
                )}
              </span>
            </div>
          </div>
        </div>

        {/* 2. Employment & Shift Information */}
        <div className="panel profile-panel">
          <div className="panel-heading">
            <div>
              <h3>
                <BriefcaseIcon size={18} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                Employment & Work Shift
              </h3>
              <p>Job role, department, and working schedule</p>
            </div>
          </div>
          <div className="profile-fields-list">
            <div className="field-row">
              <span className="field-label">Employee ID</span>
              <span className="field-value">{employee.employeeCode || `EMP${employee.id}`}</span>
            </div>
            <div className="field-row">
              <span className="field-label">Official Email</span>
              <span className="field-value">
                <MailIcon size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                {employee.email || '—'}
              </span>
            </div>
            <div className="field-row">
              <span className="field-label">Department</span>
              <span className="field-value" style={{ fontWeight: 600, color: '#0369a1' }}>
                {displayDept}
              </span>
            </div>
            <div className="field-row">
              <span className="field-label">Designation</span>
              <span className="field-value">{displayDesig || '—'}</span>
            </div>
            <div className="field-row">
              <span className="field-label">Assigned Shift</span>
              <span className="field-value">
                <strong>{displayShiftName}</strong>
                {displayShiftTime && (
                  <span style={{ color: '#64748b', fontSize: '12px', marginLeft: '6px' }}>
                    ({displayShiftTime})
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* 3. Emergency Contact Details */}
        <div className="panel profile-panel">
          <div className="panel-heading">
            <div>
              <h3>
                <PhoneIcon size={18} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                Emergency Contact
              </h3>
              <p>Designated contact person in case of an emergency</p>
            </div>
          </div>
          <div className="profile-fields-list">
            <div className="field-row">
              <span className="field-label">Contact Person Name</span>
              <span className="field-value">
                {employee.emergencyContact?.name || '—'}
              </span>
            </div>
            <div className="field-row">
              <span className="field-label">Relationship</span>
              <span className="field-value">
                {employee.emergencyContact?.relation || '—'}
              </span>
            </div>
            <div className="field-row">
              <span className="field-label">Emergency Phone</span>
              <span className="field-value" style={{ color: '#b91c1c', fontWeight: 600 }}>
                {employee.emergencyContact?.phone || '—'}
              </span>
            </div>
          </div>
        </div>

        {/* 4. Biometric & Security Details */}
        <div className="panel profile-panel">
          <div className="panel-heading">
            <div>
              <h3>
                <ShieldIcon size={18} style={{ verticalAlign: 'middle', marginRight: '6px' }} />
                Biometric & Security Settings
              </h3>
              <p>Device enrollment and hardware authentication details</p>
            </div>
          </div>
          <div className="profile-fields-list">
            <div className="field-row">
              <span className="field-label">Biometric Status</span>
              <span className="badge green">Enrolled & Active</span>
            </div>
            <div className="field-row">
              <span className="field-label">Authentication Mode</span>
              <span className="field-value">Fingerprint / Facial Recognition / RFID</span>
            </div>
            <div className="field-row">
              <span className="field-label">Grace Period Allowed</span>
              <span className="field-value">15 Minutes</span>
            </div>
            <div className="field-row">
              <span className="field-label">Workplace Gate</span>
              <span className="field-value">Main Lobby Terminal 1 & 2</span>
            </div>
          </div>
        </div>

        {/* 5. Confidential Employee Feedback & Suggestions (Admin Only) */}
        <div
          className="panel profile-panel"
          style={{
            gridColumn: '1 / -1',
            borderRadius: '14px',
            border: '1.5px solid #e9d5ff',
            background: 'linear-gradient(135deg, #ffffff 0%, #faf5ff 100%)',
            boxShadow: '0 4px 14px rgba(124, 58, 237, 0.06)',
            padding: '20px',
          }}
        >
          <div
            className="panel-heading"
            style={{
              borderBottom: '1px solid #f3e8ff',
              paddingBottom: '12px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
            }}
          >
            <div>
              <h3 style={{ margin: 0, color: '#871c4e', display: 'flex', alignItems: 'center', gap: '8px' }}>
                 Share Feedback &amp; Suggestions with Administration
              </h3>
              <p style={{ margin: '4px 0 0', color: '#871c4e', fontSize: '13px' }}>
                Have ideas for improvement, workplace feedback, or a concern? Submissions are sent confidentially to the Admin Dashboard only.
              </p>
            </div>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#6d28d9',
                backgroundColor: '#f3e8ff',
                padding: '4px 10px',
                borderRadius: '20px',
                border: '1px solid #d8b4fe',
              }}
            >
              
            </span>
          </div>

          {feedbackSuccess && (
            <div
              className="toast-banner success"
              style={{ margin: '16px 0', backgroundColor: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '10px 14px', borderRadius: '8px' }}
            >
              <div className="toast-content" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircleIcon size={18} />
                <span>{feedbackSuccess}</span>
              </div>
            </div>
          )}

          {feedbackError && (
            <div className="alert error" style={{ margin: '16px 0' }}>
              <p style={{ margin: 0 }}>{feedbackError}</p>
            </div>
          )}

          <form onSubmit={handleSubmitFeedback} style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#1e293b', marginBottom: '6px' }}>
                  Feedback Category *
                </label>
                <select
                  value={feedbackCategory}
                  onChange={(e) => setFeedbackCategory(e.target.value as any)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
                >
                  <option value="Suggestion">💡 Suggestions &amp; Ideas</option>
                  <option value="Workplace & Facilities">🏢 Workplace &amp; Facilities</option>
                  <option value="Appreciation">👏 Team Culture &amp; Appreciation</option>
                  <option value="Grievance">⚠️ Grievance &amp; Concerns</option>
                  <option value="General">📋 General Feedback</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#1e293b', marginBottom: '6px' }}>
                   Rating
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', height: '42px' }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setFeedbackRating(star)}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '22px',
                        color: star <= feedbackRating ? '#eab308' : '#cbd5e1',
                        padding: '0 2px',
                      }}
                      title={`${star} star${star > 1 ? 's' : ''}`}
                    >
                      ★
                    </button>
                  ))}
                  <span style={{ fontSize: '12px', color: '#64748b', marginLeft: '6px' }}>
                    {feedbackRating === 5
                      ? 'Excellent'
                      : feedbackRating === 4
                      ? 'Good'
                      : feedbackRating === 3
                      ? 'Neutral'
                      : feedbackRating === 2
                      ? 'Needs Attention'
                      : 'Urgent Concern'}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#1e293b', marginBottom: '6px' }}>
                Subject / Summary *
              </label>
              <input
                type="text"
                required
                value={feedbackSubject}
                onChange={(e) => setFeedbackSubject(e.target.value)}
                placeholder="Brief summary of your suggestion or feedback..."
                style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#1e293b', marginBottom: '6px' }}>
                Detailed Feedback Message *
              </label>
              <textarea
                rows={4}
                required
                value={feedbackMessage}
                onChange={(e) => setFeedbackMessage(e.target.value)}
                placeholder="Provide detailed thoughts, constructive suggestions, or feedback. We appreciate your voice..."
                style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', paddingTop: '4px' }}>
              {/* <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px', color: '#475569' }}>
                <input
                  type="checkbox"
                  checked={feedbackAnonymous}
                  onChange={(e) => setFeedbackAnonymous(e.target.checked)}
                />
                <span>Submit anonymously (do not attach my name or employee code)</span>
              </label> */}

              <button
                type="submit"
                disabled={submittingFeedback}
                className="primary"
                style={{
                  backgroundColor: '#7c3aed',
                  color: '#ffffff',
                  padding: '10px 20px',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '13px',
                  cursor: 'pointer',
                  border: 'none',
                }}
              >
                {submittingFeedback ? 'Submitting to Admin...' : 'Send Feedback to Admin →'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Comprehensive Edit Profile Modal */}
      {showEditModal && (
        <div className="modal-backdrop" onClick={() => setShowEditModal(false)}>
          <div
            className="modal-content"
            style={{ maxWidth: '820px', width: '94%', maxHeight: '92vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0 }}>Edit Complete Profile Information</h3>
                <p style={{ margin: '4px 0 0 0', color: '#64748b', fontSize: '13px' }}>
                  Update personal, organization, and emergency contact details
                </p>
              </div>
              <button
                className="close-btn"
                onClick={() => setShowEditModal(false)}
                aria-label="Close"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveAllDetails} style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Group 1: Personal Details */}
              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ProfileIcon size={16} /> Personal Information
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div className="form-group-modal">
                    <label>Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. John Doe"
                    />
                  </div>
                  <div className="form-group-modal">
                    <label>Date of Birth</label>
                    <input
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                    />
                  </div>
                  <div className="form-group-modal">
                    <label>Blood Group</label>
                    <select
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                    >
                      <option value="">Select Blood Group</option>
                      <option value="A+">A+</option>
                      <option value="A-">A-</option>
                      <option value="B+">B+</option>
                      <option value="B-">B-</option>
                      <option value="AB+">AB+</option>
                      <option value="AB-">AB-</option>
                      <option value="O+">O+</option>
                      <option value="O-">O-</option>
                    </select>
                  </div>
                  <div className="form-group-modal">
                    <label>Phone Number</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      
                    />
                  </div>
                  <div className="form-group-modal" style={{ gridColumn: '1 / -1' }}>
                    <label> Address</label>
                    <textarea
                      rows={2}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Enter full residential address..."
                    />
                  </div>
                </div>
              </div>

              {/* Group 2: Organization & Work Shift */}
              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <BriefcaseIcon size={16} /> Employment & Organization
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div className="form-group-modal">
                    <label>Employee ID </label>
                    <input
                      type="text"
                      value={employeeCode}
                      readOnly
                      onChange={(e) => setEmployeeCode(e.target.value)}
                     
                    />
                  </div>
                  <div className="form-group-modal">
                    <label>Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. employee@zenovix.com"
                    />
                  </div>
                  <div className="form-group-modal">
                    <label>Department</label>
                    <input
                      type="text"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="e.g. Software Development"
                    />
                  </div>
                  <div className="form-group-modal">
                    <label>Designation</label>
                    <input
                      type="text"
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      placeholder="e.g. Senior Engineer"
                    />
                  </div>
                  <div className="form-group-modal" style={{ gridColumn: '1 / -1' }}>
                    <label>Assigned Shift</label>
                    <select
                      value={shiftId}
                      onChange={(e) => setShiftId(Number(e.target.value))}
                    >
                      {shifts.length > 0 ? (
                        shifts.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name || s.shiftName || `Shift #${s.id}`} ({s.startTime} - {s.endTime})
                          </option>
                        ))
                      ) : (
                        <>
                          <option value={1}>Morning Shift (09:00 - 18:00)</option>
                          <option value={2}>Evening Shift (13:00 - 22:00)</option>
                          <option value={3}>Night Shift (21:00 - 06:00)</option>
                        </>
                      )}
                    </select>
                  </div>
                </div>
              </div>

              {/* Group 3: Emergency Contact Details */}
              <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ShieldIcon size={16} /> Emergency Contact
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
                  <div className="form-group-modal">
                    <label>Contact Person Name</label>
                    <input
                      type="text"
                      value={emergencyName}
                      onChange={(e) => setEmergencyName(e.target.value)}
                      placeholder="e.g. Jane Doe"
                    />
                  </div>
                  {/* <div className="form-group-modal">
                    <label>Relationship</label>
                    <input
                      type="text"
                      value={emergencyRelation}
                      onChange={(e) => setEmergencyRelation(e.target.value)}
                      placeholder="e.g. Spouse / Parent / Sibling"
                    />
                  </div> */}
                  <div className="form-group-modal">
                    <label>Emergency Contact Number</label>
                    <input
                      type="tel"
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      
                    />
                  </div>
                </div>
              </div>

              {/* Group 4: Mandatory Document Upload with Dynamic Tags & Add More Documents */}
              <div
                style={{
                  background: '#f8fafc',
                  padding: '18px',
                  borderRadius: '10px',
                  border: docFileError ? '1.5px solid #ef4444' : '1px solid #e2e8f0',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                  <h4 style={{ margin: 0, fontSize: '14.5px', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <DocumentIcon size={18} style={{ color: '#2563eb' }} />
                    Mandatory Verification Documents *
                  </h4>
                  {/* <span
                    className="badge red"
                    style={{
                      background: '#fee2e2',
                      color: '#b91c1c',
                      fontWeight: 600,
                      fontSize: '11px',
                      padding: '3px 8px',
                      borderRadius: '6px',
                    }}
                  >
                    Required Before Submit
                  </span> */}
                </div>

                <p style={{ margin: '0 0 12px 0', fontSize: '12.5px', color: '#64748b', lineHeight: 1.4 }}>
                  Upload supporting files and documents.
                </p>

                {docFileError && (
                  <div
                    className="alert error"
                    style={{
                      margin: '0 0 14px 0',
                      padding: '9px 12px',
                      fontSize: '12.5px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      color: '#991b1b',
                      borderRadius: '6px',
                    }}
                  >
                    <AlertCircleIcon size={16} style={{ flexShrink: 0 }} />
                    <span>{docFileError}</span>
                  </div>
                )}

                {/* Directly show all documents for mandatory submission (No selection dropdown) */}
                <div style={{ marginBottom: '8px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
                    Mandatory Documents Checklist ({selectedDocItems.length}):
                  </span>
                </div>

                {/* Direct Upload Slots for Each Mandatory Document */}
                {selectedDocItems.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' }}>
                    {selectedDocItems.map((doc, idx) => {
                      const normalizeName = (s: string) => (s || '').toLowerCase().replace(/[\s\-_]/g, '')
                      const existingRecord = myDocs.find((md) => {
                        return (
                          normalizeName(md.documentName) === normalizeName(doc.name) ||
                          // Use documentTypeId (number field) for accurate match
                          (doc.typeId && md.documentTypeId
                            ? Number(md.documentTypeId) === Number(doc.typeId)
                            : false)
                        )
                      })
                      const hasExistingOnRecord = Boolean(
                        existingRecord &&
                        (existingRecord.fileName ||
                          String(existingRecord.status || '').toLowerCase() === 'uploaded' ||
                          String(existingRecord.status || '').toLowerCase() === 'approved'),
                      )

                      return (
                        <div
                          key={doc.id}
                          style={{
                            background: doc.file ? '#f0fdf4' : hasExistingOnRecord ? '#f8fafc' : '#ffffff',
                            border: doc.fileError
                              ? '1.5px solid #ef4444'
                              : doc.file
                              ? '1.5px solid #86efac'
                              : hasExistingOnRecord
                              ? '1px solid #cbd5e1'
                              : '1px solid #94a3b8',
                            borderRadius: '8px',
                            padding: '14px',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              marginBottom: '8px',
                              flexWrap: 'wrap',
                              gap: '6px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span
                                style={{
                                  width: '22px',
                                  height: '22px',
                                  borderRadius: '50%',
                                  background: doc.file ? '#16a34a' : hasExistingOnRecord ? '#0284c7' : '#2563eb',
                                  color: '#ffffff',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                }}
                              >
                                {idx + 1}
                              </span>
                              <strong style={{ fontSize: '13.5px', color: '#0f172a' }}>{doc.name}</strong>
                              <span style={{ fontSize: '11px', color: '#b91c1c', fontWeight: 600 }}>* (Mandatory)</span>
                            </div>

                            {hasExistingOnRecord && !doc.file && (
                              <span
                                style={{
                                  fontSize: '11px',
                                  background: '#dbeafe',
                                  color: '#1d4ed8',
                                  borderRadius: '12px',
                                  padding: '2px 8px',
                                  fontWeight: 600,
                                }}
                              >
                                ✓ On Record ({existingRecord?.fileName || 'Uploaded'})
                              </span>
                            )}
                          </div>

                          {doc.fileError && (
                            <div
                              style={{
                                fontSize: '12px',
                                color: '#b91c1c',
                                marginBottom: '6px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <AlertCircleIcon size={14} />
                              <span>{doc.fileError}</span>
                            </div>
                          )}

                          {doc.file ? (
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                flexWrap: 'wrap',
                                gap: '8px',
                                padding: '8px 12px',
                                background: '#ffffff',
                                border: '1px solid #bbf7d0',
                                borderRadius: '6px',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <CheckCircleIcon size={16} style={{ color: '#16a34a' }} />
                                <div>
                                  <span style={{ fontSize: '13px', fontWeight: 600, color: '#15803d', display: 'block' }}>
                                    {doc.file.name}
                                  </span>
                                  <span style={{ fontSize: '11px', color: '#64748b' }}>
                                    {(doc.file.size / (1024 * 1024)).toFixed(2)} MB
                                  </span>
                                </div>
                              </div>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <label
                                  style={{
                                    padding: '4px 10px',
                                    fontSize: '12px',
                                    borderRadius: '6px',
                                    border: '1px solid #cbd5e1',
                                    background: '#f8fafc',
                                    cursor: 'pointer',
                                    fontWeight: 500,
                                  }}
                                >
                                  Change
                                  <input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png,image/webp"
                                    style={{ display: 'none' }}
                                    onChange={(e) => {
                                      const f = e.target.files?.[0] || null
                                      handleFileForTag(doc.id, f)
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  className="secondary"
                                  style={{ padding: '4px 8px', fontSize: '12px', color: '#b91c1c' }}
                                  onClick={() => handleFileForTag(doc.id, null)}
                                >
                                  Remove File
                                </button>
                              </div>
                            </div>
                          ) : (
                            <label
                              style={{
                                display: 'block',
                                border: hasExistingOnRecord ? '1.5px dashed #93c5fd' : '1.5px dashed #cbd5e1',
                                borderRadius: '6px',
                                padding: '14px',
                                textAlign: 'center',
                                cursor: 'pointer',
                                background: '#ffffff',
                                transition: 'border-color 0.2s',
                              }}
                            >
                              <UploadIcon size={20} style={{ color: hasExistingOnRecord ? '#2563eb' : '#64748b', verticalAlign: 'middle', marginRight: '6px' }} />
                              <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#334155' }}>
                                {hasExistingOnRecord
                                  ? `Click to replace file for ${doc.name} (.pdf, .jpg, .png, max 5MB)`
                                  : `Click to attach file for ${doc.name} (.pdf, .jpg, .png, max 5MB) *`}
                              </span>
                              <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png,image/webp"
                                style={{ display: 'none' }}
                                onChange={(e) => {
                                  const f = e.target.files?.[0] || null
                                  handleFileForTag(doc.id, f)
                                }}
                              />
                            </label>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}

              

                {/* Previously uploaded hint */}
                {myDocs.length > 0 && (
                  <div
                    style={{
                      marginTop: '12px',
                      padding: '8px 12px',
                      background: '#eff6ff',
                      borderRadius: '6px',
                      fontSize: '12px',
                      color: '#1e40af',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    {/* <CheckCircleIcon size={14} style={{ color: '#2563eb', flexShrink: 0 }} />
                    <span>
                      You have <strong>{myDocs.length}</strong> document(s) on file in the Document Requests section.
                    </span> */}
                  </div>
                )}
              </div>

              <div className="modal-actions" style={{ marginTop: '6px', paddingTop: '16px', borderTop: '1px solid #e2e8f0' }}>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary" disabled={saving}>
                  {saving ? 'Saving Changes...' : 'Save All Details'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
