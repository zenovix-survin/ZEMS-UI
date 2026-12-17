import { useState, useEffect, useMemo } from 'react'
import type {
  Employee,
  CelebrationPostResponseDto,
  CelebrationNotificationDto,
  EmployeeFeedbackDto,
} from '../../types/index.ts'
import {
  celebrationService,
  isCelebrationActive,
  getRemainingActiveDays,
} from '../../services/celebrationService.ts'
import { feedbackService } from '../../services/feedbackService.ts'
import { today, formatDate } from '../../utils/formatters.ts'
import {
  TrophyIcon,
  AwardIcon,
  CalendarIcon,
  CheckCircleIcon,
  SearchIcon,
  AlertCircleIcon,
  TrashIcon,
} from '../common/Icons.tsx'

interface AdminRecognitionManagementProps {
  employees: Employee[]
}

type RecognitionKind = 'eom' | 'appreciation'
type ViewTab = 'publish' | 'upcoming' | 'active_feed' | 'feedback_inbox'

export function AdminRecognitionManagement({ employees }: AdminRecognitionManagementProps) {
  const [activeTab, setActiveTab] = useState<ViewTab>('publish')
  const [celebrations, setCelebrations] = useState<CelebrationPostResponseDto[]>([])
  const [notifications, setNotifications] = useState<CelebrationNotificationDto[]>([])
  const [feedbacks, setFeedbacks] = useState<EmployeeFeedbackDto[]>([])
  const [loading, setLoading] = useState(false)
  const [publishing, setPublishing] = useState(false)
  // const [triggeringDaily, setTriggeringDaily] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  // Form State for Single Publish Window
  const [recognitionKind, setRecognitionKind] = useState<RecognitionKind>('eom')
  const [selectedEmpIds, setSelectedEmpIds] = useState<number[]>([])
  const [empSearch, setEmpSearch] = useState('')
  const [postTitle, setPostTitle] = useState('Employee of the Month')
  const [appreciationMsg, setAppreciationMsg] = useState('')
  const [postDate, setPostDate] = useState(today())
  const [badgeType, setBadgeType] = useState('Excellence')

  // Feed Filter
  const [feedFilter, setFeedFilter] = useState<'all' | 'eom' | 'appreciation' | 'wishes'>('all')

  // Auto-set default title when kind changes
  useEffect(() => {
    if (recognitionKind === 'eom') {
      const monthYear = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      setPostTitle(`Star Performer of the Month - ${monthYear}`)
    } else {
      setPostTitle('Excellence & Teamwork Appreciation')
    }
  }, [recognitionKind])

  const loadData = async () => {
    setLoading(true)
    try {
      const [allCelebrations, adminNotifs, adminFeedbacks] = await Promise.all([
        celebrationService.getCelebrations().catch(() => []),
        celebrationService.getAdminNotifications(7).catch(() => []),
        feedbackService.getFeedbacks().catch(() => []),
      ])
      setCelebrations(allCelebrations)
      setNotifications(adminNotifs)
      setFeedbacks(adminFeedbacks)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()

    const handleCelebrationUpdate = () => void loadData()
    const handleFeedbackUpdate = () => {
      void feedbackService.getFeedbacks().then((f) => setFeedbacks(f))
    }

    window.addEventListener('celebrations_updated', handleCelebrationUpdate)
    window.addEventListener('employee_feedback_updated', handleFeedbackUpdate)
    return () => {
      window.removeEventListener('celebrations_updated', handleCelebrationUpdate)
      window.removeEventListener('employee_feedback_updated', handleFeedbackUpdate)
    }
  }, [])

  // Filter employees for multi-selection dropdown
  const filteredEmployees = useMemo(() => {
    if (!empSearch.trim()) return employees
    const q = empSearch.toLowerCase()
    return employees.filter(
      (e) =>
        e.fullName.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        (e.department && e.department.toLowerCase().includes(q)),
    )
  }, [employees, empSearch])

  // Multi-selection handlers
  const handleToggleEmployee = (id: number) => {
    setSelectedEmpIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const handleSelectAllFiltered = () => {
    const ids = filteredEmployees.map((e) => e.id)
    setSelectedEmpIds((prev) => Array.from(new Set([...prev, ...ids])))
  }

  const handleClearSelected = () => {
    setSelectedEmpIds([])
  }

  // Handle Publish Recognition Submission
  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    if (selectedEmpIds.length === 0) {
      setErrorMsg('Please select at least one employee to recognize.')
      return
    }
    if (!postTitle.trim()) {
      setErrorMsg('Please provide a title for the recognition.')
      return
    }
    if (!appreciationMsg.trim()) {
      setErrorMsg('Please provide an appreciation message or citation.')
      return
    }

    setPublishing(true)
    try {
      const fullTitle =
        recognitionKind === 'appreciation' && badgeType
          ? `[${badgeType}] ${postTitle.trim()}`
          : postTitle.trim()

      await celebrationService.publishCelebration({
        employeeIds: selectedEmpIds,
        type: 1, // EmployeeOfTheMonth & Appreciations use recognition post endpoint
        title: fullTitle,
        appreciationMessage: appreciationMsg.trim(),
        postDate: postDate || today(),
        postedByName: 'Executive Leadership',
      })

      const count = selectedEmpIds.length
      setSuccessMsg(
        `✓ Successfully published recognition for ${count} employee${count > 1 ? 's' : ''}! It is now live on all employee dashboards and will remain active for 7 days.`,
      )
      setSelectedEmpIds([])
      setAppreciationMsg('')
      setTimeout(() => setSuccessMsg(''), 6000)
      void loadData()
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish recognition')
    } finally {
      setPublishing(false)
    }
  }

  // Handle Manual Trigger for Daily Wishes
  // const handleTriggerDailyCelebrations = async () => {
  //   setTriggeringDaily(true)
  //   setErrorMsg('')
  //   try {
  //     const res = await celebrationService.generateDailyCelebrations()
  //     setSuccessMsg(`✓ ${res.message || 'Daily celebration checks completed!'}`)
  //     setTimeout(() => setSuccessMsg(''), 5000)
  //     void loadData()
  //   } catch (err) {
  //     setErrorMsg(err instanceof Error ? err.message : 'Failed to check celebrations')
  //   } finally {
  //     setTriggeringDaily(false)
  //   }
  // }

  // Filter active celebrations
  const activeCelebrations = useMemo(() => {
    return celebrations.filter((c) => isCelebrationActive(c))
  }, [celebrations])

  const filteredFeed = useMemo(() => {
    if (feedFilter === 'all') return activeCelebrations
    if (feedFilter === 'eom') {
      return activeCelebrations.filter(
        (c) =>
          Number(c.type) === 1 &&
          (c.title?.toLowerCase().includes('month') || c.title?.toLowerCase().includes('star')),
      )
    }
    if (feedFilter === 'appreciation') {
      return activeCelebrations.filter(
        (c) =>
          Number(c.type) === 1 &&
          !c.title?.toLowerCase().includes('month') &&
          !c.title?.toLowerCase().includes('star'),
      )
    }
    if (feedFilter === 'wishes') {
      return activeCelebrations.filter((c) => Number(c.type) === 2 || Number(c.type) === 3)
    }
    return activeCelebrations
  }, [activeCelebrations, feedFilter])

  return (
    <div className="admin-recognition-management">
      {/* Top Banner */}
      <section className="panel" style={{ marginBottom: '20px' }}>
        <div
          className="panel-heading"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
              <TrophyIcon size={22} style={{ color: '#d97706' }} />
              Employee Recognition &amp; Celebration Hub
            </h2>
            <p style={{ margin: '4px 0 0', color: '#64748b', fontSize: '13px' }}>
              Broadcast Employee of the Month and Appreciation Kudos with multi-selection (visible on
              all employee dashboards for <strong>7 days</strong>), monitor upcoming birthdays &amp;
              work anniversaries, and review confidential employee feedback.
            </p>
          </div>
          {/* <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              className="secondary"
              onClick={() => void handleTriggerDailyCelebrations()}
              disabled={triggeringDaily}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                padding: '6px 12px',
              }}
              title="Automatically scan active employees for birthdays & work anniversaries today"
            >
              <CalendarIcon size={14} />
              <span>{triggeringDaily ? 'Checking...' : 'Run Daily Wishes Check'}</span>
            </button>
          </div> */}
        </div>

        {/* Tab Controls */}
        <div
          style={{
            display: 'flex',
            gap: '10px',
            borderBottom: '1px solid #e2e8f0',
            paddingBottom: '12px',
            marginTop: '16px',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            className={`tab-pill ${activeTab === 'publish' ? 'active' : ''}`}
            onClick={() => setActiveTab('publish')}
            style={{
              padding: '8px 16px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              border: activeTab === 'publish' ? '1px solid #d97706' : '1px solid #cbd5e1',
              backgroundColor: activeTab === 'publish' ? '#fef3c7' : '#ffffff',
              color: activeTab === 'publish' ? '#b45309' : '#475569',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            <TrophyIcon size={16} />
            <span>Publish Recognition </span>
          </button>

          <button
            type="button"
            className={`tab-pill ${activeTab === 'upcoming' ? 'active' : ''}`}
            onClick={() => setActiveTab('upcoming')}
            style={{
              padding: '8px 16px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              border: activeTab === 'upcoming' ? '1px solid #2563eb' : '1px solid #cbd5e1',
              backgroundColor: activeTab === 'upcoming' ? '#eff6ff' : '#ffffff',
              color: activeTab === 'upcoming' ? '#1d4ed8' : '#475569',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            <CalendarIcon size={16} />
            <span>Upcoming Events ({notifications.length})</span>
          </button>

          <button
            type="button"
            className={`tab-pill ${activeTab === 'active_feed' ? 'active' : ''}`}
            onClick={() => setActiveTab('active_feed')}
            style={{
              padding: '8px 16px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              border: activeTab === 'active_feed' ? '1px solid #059669' : '1px solid #cbd5e1',
              backgroundColor: activeTab === 'active_feed' ? '#ecfdf5' : '#ffffff',
              color: activeTab === 'active_feed' ? '#047857' : '#475569',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            <AwardIcon size={16} />
            <span>Live Feed on Dashboards ({activeCelebrations.length})</span>
          </button>

          <button
            type="button"
            className={`tab-pill ${activeTab === 'feedback_inbox' ? 'active' : ''}`}
            onClick={() => setActiveTab('feedback_inbox')}
            style={{
              padding: '8px 16px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              border: activeTab === 'feedback_inbox' ? '1px solid #7c3aed' : '1px solid #cbd5e1',
              backgroundColor: activeTab === 'feedback_inbox' ? '#f5f3ff' : '#ffffff',
              color: activeTab === 'feedback_inbox' ? '#6d28d9' : '#475569',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          >
            <span>💬 Employee Feedback ({feedbacks.length})</span>
          </button>
        </div>
      </section>

      {/* Success Notification */}
      {successMsg && (
        <div className="toast-banner success" style={{ marginBottom: '20px' }}>
          <div className="toast-content">
            <CheckCircleIcon size={18} />
            <span>{successMsg}</span>
          </div>
          <button type="button" className="toast-close" onClick={() => setSuccessMsg('')}>
            ✕
          </button>
        </div>
      )}

      {/* Error Notification */}
      {errorMsg && (
        <div className="alert error" style={{ marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertCircleIcon size={18} />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg('')}>
            ✕
          </button>
        </div>
      )}

      {/* TAB 1: SINGLE EMPLOYEE RECOGNITION PUBLISH WINDOW */}
      {activeTab === 'publish' && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(340px, 460px) 1fr',
            gap: '24px',
            alignItems: 'start',
          }}
        >
          {/* Unified Publish Form */}
          <div
            className="panel"
            style={{
              borderRadius: '14px',
              border: '1.5px solid #fde68a',
              background: '#ffffff',
              boxShadow: '0 4px 16px rgba(217, 119, 6, 0.08)',
            }}
          >
            <div
              className="panel-heading"
              style={{
                background: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
                padding: '16px 20px',
                borderBottom: '1px solid #fde68a',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div
                  style={{
                    width: '36px',
                    height: '36px',
                    borderRadius: '50%',
                    backgroundColor: '#f59e0b',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '18px',
                  }}
                >
                  🏆
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', color: '#92400e', fontWeight: 700 }}>
                    Publish Employee Recognition
                  </h3>
                  <small style={{ color: '#b45309' }}>
                    Multi-employee shoutout broadcast window
                  </small>
                </div>
              </div>
            </div>

            <form
              onSubmit={handlePublish}
              style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}
            >
              {/* Recognition Category / Type Selector */}
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '13px',
                    fontWeight: 600,
                    marginBottom: '6px',
                    color: '#1e293b',
                  }}
                >
                  Recognition Type *
                </label>
                <select
                  value={recognitionKind}
                  onChange={(e) => setRecognitionKind(e.target.value as RecognitionKind)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontWeight: 600,
                  }}
                >
                  <option value="eom"> Employee of the Month</option>
                  <option value="appreciation"> Employee Appreciation</option>
                </select>
                {/* <p style={{ margin: '4px 0 0', fontSize: '11px', color: '#64748b' }}>
                  Both categories support multi-employee selection and display across all employee
                  dashboards for 7 days.
                </p> */}
              </div>

              {/* Multi-Employee Selector */}
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '6px',
                  }}
                >
                  <label style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>
                    Select Employee(s) * ({selectedEmpIds.length} selected)
                  </label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      onClick={handleSelectAllFiltered}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#2563eb',
                        fontSize: '11px',
                        cursor: 'pointer',
                        fontWeight: 600,
                        padding: 0,
                      }}
                    >
                      Select All
                    </button>
                    <span style={{ color: '#cbd5e1' }}>|</span>
                    <button
                      type="button"
                      onClick={handleClearSelected}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#dc2626',
                        fontSize: '11px',
                        cursor: 'pointer',
                        fontWeight: 600,
                        padding: 0,
                      }}
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {/* Search Bar for Employee Filter */}
                <div style={{ position: 'relative', marginBottom: '8px' }}>
                  <input
                    type="text"
                    value={empSearch}
                    onChange={(e) => setEmpSearch(e.target.value)}
                    placeholder="Search employee by name, code, or department..."
                    style={{
                      width: '100%',
                      padding: '8px 12px 8px 32px',
                      borderRadius: '6px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      left: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      color: '#94a3b8',
                    }}
                  >
                    <SearchIcon size={14} />
                  </span>
                </div>

                {/* Selected Employee Badges */}
                {selectedEmpIds.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '6px',
                      marginBottom: '10px',
                      padding: '8px',
                      backgroundColor: '#f8fafc',
                      borderRadius: '8px',
                      border: '1px dashed #cbd5e1',
                      maxHeight: '100px',
                      overflowY: 'auto',
                    }}
                  >
                    {selectedEmpIds.map((id) => {
                      const emp = employees.find((e) => e.id === id)
                      if (!emp) return null
                      return (
                        <span
                          key={id}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            backgroundColor: '#e0f2fe',
                            color: '#0369a1',
                            padding: '3px 8px',
                            borderRadius: '16px',
                            fontSize: '11px',
                            fontWeight: 600,
                          }}
                        >
                          {emp.fullName} ({emp.employeeCode})
                          <button
                            type="button"
                            onClick={() => handleToggleEmployee(id)}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#0284c7',
                              cursor: 'pointer',
                              fontWeight: 700,
                              fontSize: '12px',
                              lineHeight: 1,
                              padding: '0 2px',
                            }}
                            title="Remove"
                          >
                            ×
                          </button>
                        </span>
                      )
                    })}
                  </div>
                )}

                {/* Scrollable Checkbox List */}
                <div
                  style={{
                    maxHeight: '160px',
                    overflowY: 'auto',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    padding: '6px',
                    backgroundColor: '#ffffff',
                  }}
                >
                  {filteredEmployees.length === 0 ? (
                    <p
                      style={{
                        padding: '12px',
                        textAlign: 'center',
                        color: '#94a3b8',
                        fontSize: '12px',
                        margin: 0,
                      }}
                    >
                      No employees match filter
                    </p>
                  ) : (
                    filteredEmployees.map((emp) => {
                      const isSelected = selectedEmpIds.includes(emp.id)
                      return (
                        <label
                          key={emp.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            padding: '6px 8px',
                            borderRadius: '6px',
                            cursor: 'pointer',
                            backgroundColor: isSelected ? '#f0fdf4' : 'transparent',
                            fontSize: '12px',
                            userSelect: 'none',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleToggleEmployee(emp.id)}
                            style={{ cursor: 'pointer' }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <strong style={{ color: '#0f172a' }}>{emp.fullName}</strong>{' '}
                            <span style={{ color: '#64748b' }}>({emp.employeeCode})</span>
                            <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                              {emp.department || 'General'} • {emp.designation || 'Staff'}
                            </div>
                          </div>
                        </label>
                      )
                    })
                  )}
                </div>
              </div>

              {/* Title Input */}
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '13px',
                    fontWeight: 600,
                    marginBottom: '6px',
                    color: '#1e293b',
                  }}
                >
                  Recognition Title *
                </label>
                <input
                  type="text"
                  required
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  placeholder="e.g. Star Performer of the Month / Critical Project Hero"
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                  }}
                />
              </div>

              {/* Kudos Badge (for appreciation) */}
              {recognitionKind === 'appreciation' && (
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '13px',
                      fontWeight: 600,
                      marginBottom: '6px',
                      color: '#1e293b',
                    }}
                  >
                    Appreciation Badge Type
                  </label>
                  <select
                    value={badgeType}
                    onChange={(e) => setBadgeType(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                    }}
                  >
                    <option value="Excellence">⭐ Excellence &amp; Quality</option>
                    <option value="Teamwork">🤝 Exceptional Teamwork</option>
                    <option value="Innovation">💡 Innovation &amp; Problem Solving</option>
                    <option value="Customer Hero">🦸 Customer Hero</option>
                    <option value="Leadership">🚀 Inspiring Leadership</option>
                    <option value="Rising Star">✨ Rising Star</option>
                  </select>
                </div>
              )}

              {/* Appreciation Message */}
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '13px',
                    fontWeight: 600,
                    marginBottom: '6px',
                    color: '#1e293b',
                  }}
                >
                  Appreciation Message &amp; Citation *
                </label>
                <textarea
                  rows={4}
                  required
                  value={appreciationMsg}
                  onChange={(e) => setAppreciationMsg(e.target.value)}
                  placeholder="Describe accomplishments, dedication, collaborative spirit, or key achievements..."
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                  }}
                />
              </div>

              {/* Award / Post Date */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr',
                  gap: '12px',
                }}
              >
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: '13px',
                      fontWeight: 600,
                      marginBottom: '6px',
                      color: '#1e293b',
                    }}
                  >
                    Post Date
                  </label>
                  <input
                    type="date"
                    value={postDate}
                    onChange={(e) => setPostDate(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                    }}
                  />
                </div>
              </div>

              {/* Expiration Note */}
              {/* <div
                style={{
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '8px',
                  padding: '10px 12px',
                  fontSize: '12px',
                  color: '#475569',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '16px' }}>⏱️</span>
                <span>
                  <strong>7-Day Broadcast Rule:</strong> This recognition will be broadcast to all
                  employees on their dashboard for exactly 7 days, after which it will automatically
                  disappear.
                </span>
              </div> */}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={publishing}
                className="primary"
                style={{
                  backgroundColor: recognitionKind === 'eom' ? '#d97706' : '#7c3aed',
                  color: '#ffffff',
                  padding: '12px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  border: 'none',
                }}
              >
                <TrophyIcon size={18} />
                <span>
                  {publishing
                    ? 'Broadcasting Recognition...'
                    : `Publish ${recognitionKind === 'eom' ? 'Employee of the Month' : 'Appreciation'}`}
                </span>
              </button>
            </form>
          </div>

          {/* Quick Overview & Recent Active Highlights */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Live Dashboard Notice Card */}
            <div
              className="panel"
              style={{
                borderRadius: '14px',
                border: '1px solid #bfdbfe',
                background: 'linear-gradient(135deg, #f0fdf4 0%, #eff6ff 100%)',
                padding: '20px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '24px' }}>📡</span>
                <div>
                  <h4 style={{ margin: 0, color: '#1e3a8a', fontSize: '15px' }}>
                    Active Employee Dashboard Broadcast
                  </h4>
                  <p style={{ margin: '2px 0 0', color: '#1e40af', fontSize: '12px' }}>
                    Currently <strong>{activeCelebrations.length}</strong> recognition / celebration
                    events active across all staff portals.
                  </p>
                </div>
              </div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                  gap: '12px',
                  marginTop: '16px',
                }}
              >
                <div
                  style={{
                    background: '#ffffff',
                    padding: '12px',
                    borderRadius: '8px',
                    border: '1px solid #dbeafe',
                    textAlign: 'center',
                  }}
                >
                  <small style={{ color: '#64748b', fontSize: '11px' }}>Active Recognitions</small>
                  <h3 style={{ margin: '4px 0 0', color: '#d97706', fontSize: '20px' }}>
                    {activeCelebrations.filter((c) => Number(c.type) === 1).length}
                  </h3>
                </div>
                <div
                  style={{
                    background: '#ffffff',
                    padding: '12px',
                    borderRadius: '8px',
                    border: '1px solid #dbeafe',
                    textAlign: 'center',
                  }}
                >
                  <small style={{ color: '#64748b', fontSize: '11px' }}>Upcoming (7 Days)</small>
                  <h3 style={{ margin: '4px 0 0', color: '#2563eb', fontSize: '20px' }}>
                    {notifications.length}
                  </h3>
                </div>
                <div
                  style={{
                    background: '#ffffff',
                    padding: '12px',
                    borderRadius: '8px',
                    border: '1px solid #dbeafe',
                    textAlign: 'center',
                  }}
                >
                  <small style={{ color: '#64748b', fontSize: '11px' }}>Employee Feedback</small>
                  <h3 style={{ margin: '4px 0 0', color: '#7c3aed', fontSize: '20px' }}>
                    {feedbacks.length}
                  </h3>
                </div>
              </div>
            </div>

            {/* Active Highlights */}
            <div className="panel" style={{ borderRadius: '14px' }}>
              <div
                className="panel-heading"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '14px 18px',
                  borderBottom: '1px solid #e2e8f0',
                }}
              >
                <strong style={{ fontSize: '14px' }}>Currently Active on Employee Dashboards</strong>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setActiveTab('active_feed')}
                  style={{ fontSize: '11px', padding: '4px 8px' }}
                >
                  View Full Feed →
                </button>
              </div>

              {activeCelebrations.length === 0 ? (
                <div style={{ padding: '30px', textAlign: 'center', color: '#94a3b8' }}>
                  <p style={{ margin: 0, fontSize: '13px' }}>
                    No active celebrations or recognitions right now. Use the publish form to create one!
                  </p>
                </div>
              ) : (
                <div
                  style={{
                    padding: '14px 18px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                  }}
                >
                  {activeCelebrations.slice(0, 3).map((item) => {
                    const remainingDays = getRemainingActiveDays(item)
                    const isTodayWish = Number(item.type) === 2 || Number(item.type) === 3
                    const recognized = item.recognizedEmployees || item.employees || []

                    return (
                      <div
                        key={item.id}
                        style={{
                          border: '1px solid #e2e8f0',
                          borderRadius: '10px',
                          padding: '12px 14px',
                          backgroundColor: isTodayWish ? '#f0fdf4' : '#fffbeb',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '8px',
                          }}
                        >
                          <div>
                            <span
                              style={{
                                fontSize: '11px',
                                fontWeight: 700,
                                color: isTodayWish ? '#166534' : '#b45309',
                                textTransform: 'uppercase',
                              }}
                            >
                              {isTodayWish
                                ? Number(item.type) === 2
                                  ? '🎂 Birthday Wish'
                                  : '🎊 Work Anniversary'
                                : '🏆 Recognition Post'}
                            </span>
                            <h4
                              style={{
                                margin: '2px 0 4px',
                                fontSize: '14px',
                                color: '#0f172a',
                              }}
                            >
                              {item.title}
                            </h4>
                          </div>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 600,
                              padding: '2px 8px',
                              borderRadius: '12px',
                              backgroundColor: isTodayWish ? '#dcfce7' : '#fef3c7',
                              color: isTodayWish ? '#15803d' : '#92400e',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {isTodayWish
                              ? '⭐ Active Today Only'
                              : `⏱ Visible for ${remainingDays}d`}
                          </span>
                        </div>

                        {recognized.length > 0 && (
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '4px',
                              margin: '6px 0',
                            }}
                          >
                            {recognized.map((e) => (
                              <span
                                key={e.id || e.employeeCode}
                                style={{
                                  fontSize: '11px',
                                  padding: '1px 6px',
                                  borderRadius: '4px',
                                  backgroundColor: '#ffffff',
                                  border: '1px solid #cbd5e1',
                                  color: '#334155',
                                }}
                              >
                                👤 {e.fullName || e.employeeName || e.employeeCode}
                              </span>
                            ))}
                          </div>
                        )}

                        <p
                          style={{
                            margin: '4px 0 0',
                            fontSize: '12px',
                            color: '#475569',
                            lineHeight: 1.4,
                          }}
                        >
                          "{item.appreciationMessage || item.message}"
                        </p>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: UPCOMING MILESTONES (ADMIN NOTIFICATIONS) */}
      {activeTab === 'upcoming' && (
        <div className="panel" style={{ borderRadius: '14px' }}>
          <div
            className="panel-heading"
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '16px' }}>
                Upcoming Birthdays &amp; Work Anniversaries (Next 7 Days)
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>
                Automated detection horizon alerts for HR &amp; management.
              </p>
            </div>
            <button
              type="button"
              className="secondary"
              onClick={() => void loadData()}
              disabled={loading}
              style={{ fontSize: '12px', padding: '6px 12px' }}
            >
              {loading ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>

          {notifications.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
              <span style={{ fontSize: '32px' }}>🎈</span>
              <p style={{ margin: '8px 0 0', fontSize: '14px', fontWeight: 500 }}>
                No employee birthdays or work anniversaries coming up in the next 7 days.
              </p>
              {/* <small style={{ color: '#94a3b8' }}>
                Click "Run Daily Wishes Check" above to trigger manual evaluation.
              </small> */} 
            </div>
          ) : (
            <div style={{ padding: '20px' }}>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
                  gap: '16px',
                }}
              >
                {notifications.map((notif, idx) => {
                  const isBday = Number(notif.type) === 2 || notif.typeDescription?.includes('Birthday')
                  return (
                    <div
                      key={`${notif.employeeId}-${idx}`}
                      style={{
                        borderRadius: '12px',
                        border: isBday ? '1.5px solid #fbcfe8' : '1.5px solid #bfdbfe',
                        background: isBday
                          ? 'linear-gradient(135deg, #fff1f2 0%, #fdf2f8 100%)'
                          : 'linear-gradient(135deg, #eff6ff 0%, #f0fdf4 100%)',
                        padding: '16px',
                        boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: '8px',
                        }}
                      >
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '12px',
                            backgroundColor: isBday ? '#fce7f3' : '#dbeafe',
                            color: isBday ? '#9d174d' : '#1e40af',
                          }}
                        >
                          {isBday ? '🎂 Upcoming Birthday' : '🎊 Work Anniversary'}
                        </span>
                        <span
                          style={{
                            fontSize: '12px',
                            fontWeight: 700,
                            color: notif.daysRemaining === 0 ? '#15803d' : '#b45309',
                          }}
                        >
                          {notif.daysRemaining === 0
                            ? '⭐ TODAY!'
                            : `In ${notif.daysRemaining} day${notif.daysRemaining > 1 ? 's' : ''}`}
                        </span>
                      </div>

                      <h4 style={{ margin: '4px 0 2px', fontSize: '15px', color: '#0f172a' }}>
                        {notif.employeeName}
                      </h4>
                      <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>
                        {notif.employeeCode} • {notif.department || 'General'}
                      </p>

                      {notif.milestoneCount !== undefined && notif.milestoneCount > 0 && (
                        <p
                          style={{
                            margin: '8px 0 0',
                            fontSize: '12px',
                            fontWeight: 600,
                            color: '#059669',
                          }}
                        >
                          🌟 {notif.milestoneCount} Year Milestone
                        </p>
                      )}

                      <div style={{ marginTop: '12px', fontSize: '11px', color: '#64748b' }}>
                        Event Date: <strong>{formatDate(notif.eventDate)}</strong>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LIVE CELEBRATION FEED */}
      {activeTab === 'active_feed' && (
        <div className="panel" style={{ borderRadius: '14px' }}>
          <div
            className="panel-heading"
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '16px' }}>Active Dashboard Celebrations</h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>
                Items currently displayed to employees. Recognitions expire after 7 days; daily wishes
                expire at midnight.
              </p>
            </div>

            {/* Filter pills */}
            <div style={{ display: 'flex', gap: '8px' }}>
              {(
                [
                  ['all', 'All Active'],
                  ['eom', 'Employee of the Month'],
                  ['appreciation', 'Appreciations'],
                  ['wishes', 'Birthdays & Anniversaries'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFeedFilter(k)}
                  style={{
                    padding: '4px 10px',
                    fontSize: '12px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: feedFilter === k ? '#2563eb' : '#ffffff',
                    color: feedFilter === k ? '#ffffff' : '#475569',
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredFeed.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
              <p style={{ margin: 0, fontSize: '14px' }}>
                No celebration posts match this filter or are currently active.
              </p>
            </div>
          ) : (
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {filteredFeed.map((item) => {
                const isTodayWish = Number(item.type) === 2 || Number(item.type) === 3
                const remainingDays = getRemainingActiveDays(item)
                const recognized = item.recognizedEmployees || item.employees || []

                return (
                  <div
                    key={item.id}
                    style={{
                      border: isTodayWish ? '1px solid #bbf7d0' : '1px solid #fde68a',
                      background: isTodayWish
                        ? 'linear-gradient(135deg, #f0fdf4 0%, #ffffff 100%)'
                        : 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)',
                      borderRadius: '12px',
                      padding: '16px 20px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)',
                    }}
                  >
                    <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-start' }}>
                      <div
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '50%',
                          backgroundColor: isTodayWish ? '#10b981' : '#f59e0b',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '20px',
                          flexShrink: 0,
                        }}
                      >
                        {isTodayWish ? (Number(item.type) === 2 ? '🎂' : '🎊') : '🏆'}
                      </div>

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <h4 style={{ margin: 0, fontSize: '15px', color: '#0f172a' }}>
                            {item.title}
                          </h4>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '12px',
                              backgroundColor: isTodayWish ? '#dcfce7' : '#fef3c7',
                              color: isTodayWish ? '#166534' : '#92400e',
                            }}
                          >
                            {isTodayWish
                              ? 'Active Today Only (24h)'
                              : `Visible for ${remainingDays} more day${remainingDays !== 1 ? 's' : ''}`}
                          </span>
                        </div>

                        {/* Recognized employees tags */}
                        {recognized.length > 0 && (
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '6px',
                              margin: '8px 0 6px',
                            }}
                          >
                            {recognized.map((emp) => (
                              <span
                                key={emp.id || emp.employeeCode}
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  backgroundColor: '#ffffff',
                                  color: '#1e293b',
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  border: '1px solid #cbd5e1',
                                }}
                              >
                                🌟 {emp.fullName || emp.employeeName || emp.employeeCode}
                                {emp.department ? ` • ${emp.department}` : ''}
                              </span>
                            ))}
                          </div>
                        )}

                        <p
                          style={{
                            margin: '6px 0 4px',
                            fontSize: '13px',
                            color: '#334155',
                            lineHeight: 1.5,
                          }}
                        >
                          "{item.appreciationMessage || item.message}"
                        </p>

                        <small style={{ color: '#64748b' }}>
                          Published on {formatDate(item.postDate || item.createdAt)}
                          {item.postedByName ? ` by ${item.postedByName}` : ''}
                        </small>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: EMPLOYEE FEEDBACK INBOX (ADMIN ONLY) */}
      {activeTab === 'feedback_inbox' && (
        <div className="panel" style={{ borderRadius: '14px' }}>
          <div
            className="panel-heading"
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid #e2e8f0',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>💬</span> Confidential Employee Feedback Inbox
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>
                Feedbacks submitted by employees via their profile section (strictly confidential to
                administrators).
              </p>
            </div>
            <button
              type="button"
              className="secondary"
              onClick={() => void feedbackService.getFeedbacks().then((f) => setFeedbacks(f))}
              style={{ fontSize: '12px', padding: '6px 12px' }}
            >
              Refresh
            </button>
          </div>

          {feedbacks.length === 0 ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#64748b' }}>
              <span style={{ fontSize: '32px' }}>📫</span>
              <p style={{ margin: '8px 0 0', fontSize: '14px', fontWeight: 500 }}>
                No employee feedback submissions yet.
              </p>
              <small style={{ color: '#94a3b8' }}>
                When employees submit suggestions or comments from their profile, they will appear here.
              </small>
            </div>
          ) : (
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {feedbacks.map((fb) => (
                <div
                  key={fb.id}
                  style={{
                    border: '1px solid #e2e8f0',
                    borderRadius: '12px',
                    padding: '16px 20px',
                    backgroundColor: fb.status === 'New' ? '#fdf4ff' : '#ffffff',
                    boxShadow: '0 2px 6px rgba(0, 0, 0, 0.03)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: '12px',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '12px',
                            backgroundColor: '#e9d5ff',
                            color: '#6b21a8',
                          }}
                        >
                          {fb.category}
                        </span>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: '12px',
                            backgroundColor:
                              fb.status === 'New'
                                ? '#fef3c7'
                                : fb.status === 'Reviewed'
                                ? '#dbeafe'
                                : '#dcfce7',
                            color:
                              fb.status === 'New'
                                ? '#b45309'
                                : fb.status === 'Reviewed'
                                ? '#1d4ed8'
                                : '#15803d',
                          }}
                        >
                          Status: {fb.status}
                        </span>
                        {fb.rating && (
                          <span style={{ fontSize: '12px', color: '#eab308' }}>
                            {'★'.repeat(fb.rating)}
                            {'☆'.repeat(5 - fb.rating)}
                          </span>
                        )}
                      </div>

                      <h4 style={{ margin: '8px 0 4px', fontSize: '15px', color: '#0f172a' }}>
                        {fb.subject}
                      </h4>

                      <p
                        style={{
                          margin: '4px 0 8px',
                          fontSize: '13px',
                          color: '#334155',
                          lineHeight: 1.5,
                        }}
                      >
                        {fb.message}
                      </p>

                      <div style={{ fontSize: '11px', color: '#64748b' }}>
                        Submitted by:{' '}
                        <strong>
                          {fb.isAnonymous
                            ? '🕵️ Anonymous Employee'
                            : `${fb.employeeName || 'Staff'} (${fb.employeeCode || ''}) • ${fb.department || 'General'}`}
                        </strong>{' '}
                        • {formatDate(fb.submittedAt)}
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <select
                        value={fb.status}
                        onChange={(e) => {
                          const val = e.target.value as 'New' | 'Reviewed' | 'Resolved'
                          void feedbackService.updateFeedbackStatus(fb.id, val).then(() => {
                            setFeedbacks((prev) =>
                              prev.map((x) => (x.id === fb.id ? { ...x, status: val } : x)),
                            )
                          })
                        }}
                        style={{
                          fontSize: '11px',
                          padding: '4px 8px',
                          borderRadius: '6px',
                          border: '1px solid #cbd5e1',
                          cursor: 'pointer',
                        }}
                      >
                        <option value="New">Mark: New</option>
                        <option value="Reviewed">Mark: Reviewed</option>
                        <option value="Resolved">Mark: Resolved</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this feedback?')) {
                            void feedbackService.deleteFeedback(fb.id).then(() => {
                              setFeedbacks((prev) => prev.filter((x) => x.id !== fb.id))
                            })
                          }
                        }}
                        className="secondary"
                        style={{
                          color: '#dc2626',
                          borderColor: '#fca5a5',
                          padding: '3px 6px',
                          fontSize: '11px',
                        }}
                        title="Delete feedback"
                      >
                        <TrashIcon size={12} /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
