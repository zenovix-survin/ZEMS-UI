import { useState, useEffect, useMemo } from 'react'
import type { CelebrationPostResponseDto } from '../../types/index.ts'
import {
  celebrationService,
  isCelebrationActive,
  getRemainingActiveDays,
} from '../../services/celebrationService.ts'
import { formatDate } from '../../utils/formatters.ts'

export function EmployeeAppreciationWindow() {
  const [celebrations, setCelebrations] = useState<CelebrationPostResponseDto[]>([])
  const [activeTab, setActiveTab] = useState<'all' | 'eom' | 'wishes' | 'kudos'>('all')
  const [isExpanded, setIsExpanded] = useState(true)

  const loadCelebrations = async () => {
    try {
      const [todayPosts, allPosts] = await Promise.all([
        celebrationService.getTodayCelebrations().catch(() => []),
        celebrationService.getCelebrations().catch(() => []),
      ])

      // Merge and deduplicate by id
      const postMap = new Map<string | number, CelebrationPostResponseDto>()
      allPosts.forEach((p) => postMap.set(p.id, p))
      todayPosts.forEach((p) => postMap.set(p.id, p))

      setCelebrations(Array.from(postMap.values()))
    } catch {
      // ignore
    }
  }

  useEffect(() => {
let timer: ReturnType<typeof setTimeout> | null = null
    void loadCelebrations()

    const handleUpdate = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        void loadCelebrations()
      }, 500)
    }
    window.addEventListener('celebrations_updated', handleUpdate)
    return () => {
      if (timer) clearTimeout(timer)
      window.removeEventListener('celebrations_updated', handleUpdate)
    }
  }, [])

  // Strictly enforce the active rules:
  // - Type 2 (Birthday) and Type 3 (Work Anniversary): Active on that particular day only, disappear after 24h / day change
  // - Type 1 (Employee of the Month / Appreciations): Active for 7 days then disappear
  const activePosts = useMemo(() => {
    return celebrations.filter((c) => isCelebrationActive(c))
  }, [celebrations])

  // Split into categories
  const birthdayAndAnniversaryPosts = useMemo(() => {
    return activePosts.filter((c) => Number(c.type) === 2 || Number(c.type) === 3)
  }, [activePosts])

  const eomPosts = useMemo(() => {
    return activePosts.filter(
      (c) =>
        Number(c.type) === 1 &&
        (c.title?.toLowerCase().includes('month') || c.title?.toLowerCase().includes('star')),
    )
  }, [activePosts])

  const appreciationPosts = useMemo(() => {
    return activePosts.filter(
      (c) =>
        Number(c.type) === 1 &&
        !c.title?.toLowerCase().includes('month') &&
        !c.title?.toLowerCase().includes('star'),
    )
  }, [activePosts])

  if (activePosts.length === 0) {
    return null
  }

  return (
    <div
      className="employee-appreciation-window"
      style={{
        background: '#ffffff',
        borderRadius: '16px',
        border: '1px solid #e2e8f0',
        boxShadow: '0 4px 20px -2px rgba(0, 0, 0, 0.06)',
        marginBottom: '24px',
        overflow: 'hidden',
      }}
    >
      {/* Celebration Header */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 50%, #0f172a 100%)',
          padding: '16px 24px',
          color: '#ffffff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '18px',
              boxShadow: '0 4px 12px rgba(245, 158, 11, 0.4)',
            }}
          >
            🏆
          </div>
          <div>
            <h3
              style={{
                margin: 0,
                fontSize: '16px',
                fontWeight: 700,
                color: '#ffffff',
                letterSpacing: '0.2px',
              }}
            >
              Employee Recognition &amp; Celebration Hub
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#94a3b8' }}>
              Celebrating our star colleagues, today&apos;s special milestones, and team achievements.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {/* Filter Pills */}
          <button
            type="button"
            className={`tab-pill ${activeTab === 'all' ? 'active' : ''}`}
            style={{
              padding: '4px 10px',
              fontSize: '12px',
              borderRadius: '6px',
              backgroundColor: activeTab === 'all' ? '#2563eb' : 'rgba(255, 255, 255, 0.1)',
              color: '#ffffff',
              border: 0,
              cursor: 'pointer',
            }}
            onClick={() => setActiveTab('all')}
          >
            All Celebrations ({activePosts.length})
          </button>

          {birthdayAndAnniversaryPosts.length > 0 && (
            <button
              type="button"
              className={`tab-pill ${activeTab === 'wishes' ? 'active' : ''}`}
              style={{
                padding: '4px 10px',
                fontSize: '12px',
                borderRadius: '6px',
                backgroundColor: activeTab === 'wishes' ? '#059669' : 'rgba(255, 255, 255, 0.1)',
                color: '#ffffff',
                border: 0,
                cursor: 'pointer',
              }}
              onClick={() => setActiveTab('wishes')}
            >
              🎉 Today&apos;s Wishes ({birthdayAndAnniversaryPosts.length})
            </button>
          )}

          {eomPosts.length > 0 && (
            <button
              type="button"
              className={`tab-pill ${activeTab === 'eom' ? 'active' : ''}`}
              style={{
                padding: '4px 10px',
                fontSize: '12px',
                borderRadius: '6px',
                backgroundColor: activeTab === 'eom' ? '#d97706' : 'rgba(255, 255, 255, 0.1)',
                color: '#ffffff',
                border: 0,
                cursor: 'pointer',
              }}
              onClick={() => setActiveTab('eom')}
            >
              🏆 Employee of the Month ({eomPosts.length})
            </button>
          )}

          {appreciationPosts.length > 0 && (
            <button
              type="button"
              className={`tab-pill ${activeTab === 'kudos' ? 'active' : ''}`}
              style={{
                padding: '4px 10px',
                fontSize: '12px',
                borderRadius: '6px',
                backgroundColor: activeTab === 'kudos' ? '#7c3aed' : 'rgba(255, 255, 255, 0.1)',
                color: '#ffffff',
                border: 0,
                cursor: 'pointer',
              }}
              onClick={() => setActiveTab('kudos')}
            >
              🌟 Appreciations ({appreciationPosts.length})
            </button>
          )}

          {/* Minimize / Expand Toggle */}
          <button
            type="button"
            className="secondary"
            style={{
              padding: '4px 10px',
              fontSize: '12px',
              color: '#cbd5e1',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              borderColor: 'rgba(255, 255, 255, 0.15)',
              cursor: 'pointer',
            }}
            onClick={() => setIsExpanded(!isExpanded)}
            title={isExpanded ? 'Collapse celebration panel' : 'Expand celebration panel'}
          >
            {isExpanded ? 'Hide ▲' : 'Show Details ▼'}
          </button>
        </div>
      </div>

      {/* Expanded Content Area */}
      {isExpanded && (
        <div
          style={{
            padding: '20px 24px',
            backgroundColor: '#fafafa',
            display: 'flex',
            flexDirection: 'column',
            gap: '20px',
          }}
        >
          {/* SECTION 1: TODAY'S BIRTHDAYS & WORK ANNIVERSARIES (AUTOMATIC 24-HOUR / SAME-DAY WISHES) */}
          {(activeTab === 'all' || activeTab === 'wishes') &&
            birthdayAndAnniversaryPosts.length > 0 && (
              <div
                style={{
                  background:
                    'linear-gradient(135deg, #ecfdf5 0%, #f0fdf4 40%, #e0f2fe 100%)',
                  border: '1.5px solid #86efac',
                  borderRadius: '14px',
                  padding: '20px 24px',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.1)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '14px',
                    borderBottom: '1px solid #bbf7d0',
                    paddingBottom: '10px',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '22px' }}>🎂</span>
                    <strong style={{ fontSize: '16px', color: '#166534' }}>
                      Today&apos;s Special Celebrations &amp; Wishes
                    </strong>
                  </div>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      backgroundColor: '#dcfce7',
                      color: '#15803d',
                      padding: '3px 10px',
                      borderRadius: '20px',
                      border: '1px solid #86efac',
                    }}
                  >
                    ✨ Active Today (24 Hours)
                  </span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                    gap: '14px',
                  }}
                >
                  {birthdayAndAnniversaryPosts.map((post) => {
                    const isBday = Number(post.type) === 2
                    const recognized = post.recognizedEmployees || post.employees || []

                    return (
                      <div
                        key={post.id}
                        style={{
                          backgroundColor: '#ffffff',
                          borderRadius: '12px',
                          border: isBday ? '1px solid #fbcfe8' : '1px solid #bfdbfe',
                          padding: '16px',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '14px',
                          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)',
                        }}
                      >
                        <div
                          style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '50%',
                            backgroundColor: isBday ? '#f43f5e' : '#2563eb',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '22px',
                            flexShrink: 0,
                            boxShadow: isBday
                              ? '0 4px 10px rgba(244, 63, 94, 0.3)'
                              : '0 4px 10px rgba(37, 99, 235, 0.3)',
                          }}
                        >
                          {isBday ? '🎂' : '🎊'}
                        </div>

                        <div style={{ flex: 1 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                            }}
                          >
                            <span
                              style={{
                                fontSize: '11px',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                color: isBday ? '#e11d48' : '#1d4ed8',
                              }}
                            >
                              {isBday ? 'Happy Birthday!' : 'Work Anniversary Milestone!'}
                            </span>
                            <span
                              style={{
                                fontSize: '11px',
                                color: '#64748b',
                              }}
                            >
                              {formatDate(post.postDate || post.createdAt)}
                            </span>
                          </div>

                          <h4 style={{ margin: '4px 0 2px', fontSize: '16px', color: '#0f172a' }}>
                            {post.title}
                          </h4>

                          {recognized.length > 0 && (
                            <div
                              style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                gap: '4px',
                                margin: '4px 0 6px',
                              }}
                            >
                              {recognized.map((emp) => (
                                <span
                                  key={emp.id || emp.employeeCode}
                                  style={{
                                    fontSize: '11px',
                                    fontWeight: 600,
                                    color: '#0f172a',
                                    backgroundColor: '#f1f5f9',
                                    padding: '2px 8px',
                                    borderRadius: '4px',
                                  }}
                                >
                                  👤 {emp.fullName || emp.employeeName || emp.employeeCode}
                                  {emp.department ? ` (${emp.department})` : ''}
                                </span>
                              ))}
                            </div>
                          )}

                          <p
                            style={{
                              margin: '4px 0 0',
                              fontSize: '13px',
                              color: '#334155',
                              lineHeight: 1.4,
                            }}
                          >
                            "{post.appreciationMessage || post.message}"
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

          {/* SECTION 2: EMPLOYEE OF THE MONTH SPOTLIGHTS (ACTIVE FOR 7 DAYS) */}
          {(activeTab === 'all' || activeTab === 'eom') && eomPosts.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {eomPosts.map((post) => {
                const remainingDays = getRemainingActiveDays(post)
                const recognized = post.recognizedEmployees || post.employees || []

                return (
                  <div
                    key={post.id}
                    style={{
                      background:
                        'linear-gradient(135deg, #fffbeb 0%, #fef3c7 40%, #fef9c3 100%)',
                      border: '1.5px solid #fde68a',
                      borderRadius: '14px',
                      padding: '20px 24px',
                      position: 'relative',
                      boxShadow: '0 4px 14px rgba(217, 119, 6, 0.12)',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: '16px',
                        right: '20px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <span
                        style={{
                          backgroundColor: '#d97706',
                          color: '#ffffff',
                          fontWeight: 700,
                          fontSize: '11px',
                          letterSpacing: '0.5px',
                          textTransform: 'uppercase',
                          padding: '4px 10px',
                          borderRadius: '20px',
                          boxShadow: '0 2px 6px rgba(217, 119, 6, 0.3)',
                        }}
                      >
                        ⏱️ Active for {remainingDays} more day{remainingDays !== 1 ? 's' : ''}
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        gap: '20px',
                        alignItems: 'flex-start',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div
                        style={{
                          width: '60px',
                          height: '60px',
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '28px',
                          boxShadow: '0 6px 16px rgba(217, 119, 6, 0.35)',
                          flexShrink: 0,
                        }}
                      >
                        🏆
                      </div>

                      <div style={{ flex: 1, minWidth: '260px' }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            style={{
                              fontSize: '12px',
                              fontWeight: 700,
                              color: '#b45309',
                              letterSpacing: '0.8px',
                              textTransform: 'uppercase',
                            }}
                          >
                            Official Employee of the Month Recognition
                          </span>
                        </div>

                        <h2
                          style={{
                            margin: '4px 0 6px',
                            fontSize: '20px',
                            fontWeight: 800,
                            color: '#78350f',
                          }}
                        >
                          {post.title}
                        </h2>

                        {/* Multi-employee badge showcase */}
                        {recognized.length > 0 && (
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: '6px',
                              marginBottom: '8px',
                            }}
                          >
                            {recognized.map((emp) => (
                              <span
                                key={emp.id || emp.employeeCode}
                                style={{
                                  fontSize: '13px',
                                  fontWeight: 700,
                                  color: '#92400e',
                                  backgroundColor: '#ffffff',
                                  padding: '3px 10px',
                                  borderRadius: '6px',
                                  border: '1px solid #fde68a',
                                  boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
                                }}
                              >
                                🌟 {emp.fullName || emp.employeeName || emp.employeeCode}
                                {emp.department ? ` (${emp.department})` : ''}
                              </span>
                            ))}
                          </div>
                        )}

                        <p
                          style={{
                            margin: '6px 0 8px',
                            fontSize: '14px',
                            color: '#451a03',
                            lineHeight: 1.5,
                            maxWidth: '900px',
                          }}
                        >
                          "{post.appreciationMessage || post.message}"
                        </p>

                        {/* <small style={{ color: '#92400e', fontSize: '11px' }}>
                          Awarded on {formatDate(post.postDate || post.createdAt)} • Broadcasted to
                          all team members for 7 days
                        </small> */}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* SECTION 3: APPRECIATION SHOUTOUTS & KUDOS STREAM (ACTIVE FOR 7 DAYS) */}
          {(activeTab === 'all' || activeTab === 'kudos') && appreciationPosts.length > 0 && (
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e9d5ff',
                borderRadius: '14px',
                padding: '20px',
                boxShadow: '0 2px 8px rgba(124, 58, 237, 0.05)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '14px',
                  borderBottom: '1px solid #f3e8ff',
                  paddingBottom: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '20px' }}>🌟</span>
                  <strong style={{ fontSize: '15px', color: '#581c87' }}>
                    Recent Team Appreciations &amp; Kudos
                  </strong>
                </div>
                <span
                  style={{
                    fontSize: '11px',
                    color: '#7c3aed',
                    fontWeight: 600,
                    backgroundColor: '#f3e8ff',
                    padding: '2px 8px',
                    borderRadius: '12px',
                  }}
                >
                  {appreciationPosts.length} Shoutout{appreciationPosts.length !== 1 ? 's' : ''} (7-Day
                  Stream)
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                  gap: '14px',
                }}
              >
                {appreciationPosts.map((post) => {
                  const remainingDays = getRemainingActiveDays(post)
                  const recognized = post.recognizedEmployees || post.employees || []

                  return (
                    <div
                      key={post.id}
                      style={{
                        background: 'linear-gradient(135deg, #faf5ff 0%, #f3e8ff 100%)',
                        border: '1px solid #e9d5ff',
                        borderRadius: '10px',
                        padding: '14px',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: '12px',
                      }}
                    >
                      <div
                        style={{
                          width: '42px',
                          height: '42px',
                          borderRadius: '50%',
                          backgroundColor: '#7c3aed',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '18px',
                          flexShrink: 0,
                          boxShadow: '0 4px 10px rgba(124, 58, 237, 0.3)',
                        }}
                      >
                        👏
                      </div>

                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: '6px',
                          }}
                        >
                          <h4 style={{ margin: 0, fontSize: '14px', color: '#4c1d95' }}>
                            {post.title}
                          </h4>
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 700,
                              color: '#6d28d9',
                              backgroundColor: '#ffffff',
                              padding: '2px 6px',
                              borderRadius: '10px',
                              border: '1px solid #d8b4fe',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            ⏱️ {remainingDays}d left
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
                            {recognized.map((emp) => (
                              <span
                                key={emp.id || emp.employeeCode}
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  color: '#581c87',
                                  backgroundColor: '#ffffff',
                                  padding: '1px 6px',
                                  borderRadius: '4px',
                                }}
                              >
                                👤 {emp.fullName || emp.employeeName || emp.employeeCode}
                              </span>
                            ))}
                          </div>
                        )}

                        <p
                          style={{
                            margin: '4px 0 6px',
                            fontSize: '12px',
                            color: '#2e1065',
                            lineHeight: 1.4,
                          }}
                        >
                          "{post.appreciationMessage || post.message}"
                        </p>

                        <small style={{ color: '#7e22ce', fontSize: '11px' }}>
                          Shared on {formatDate(post.postDate || post.createdAt)}
                          {post.postedByName ? ` by ${post.postedByName}` : ''}
                        </small>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
