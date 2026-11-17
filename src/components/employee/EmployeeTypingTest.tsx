import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import type {
  User,
  TypingMode,
  TypingPassageDto,
  TypingTestDto,
  TypingResultDto,
  TypingProgressResponseDto,
  TypingAttemptDto,
} from '../../types/index.ts'
import {
  api,
  formatDateTime,
  formatDurationSeconds,
  mapTypingMode,
  today,
} from '../../services/api.ts'
import {
  KeyboardIcon,
  TrophyIcon,
  LockIcon,
  UnlockIcon,
  TimerIcon,
  RefreshIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  AwardIcon,
  SearchIcon,
  CloseIcon,
  CheckIcon,
  KeyIcon,
} from '../common/Icons.tsx'

interface EmployeeTypingTestProps {
  user: User
}

const MODES: { key: TypingMode; title: string; level: number; desc: string; color: string }[] = [
  {
    key: 'Easy',
    title: 'Easy Mode',
    level: 1,
    desc: 'Workplace essentials & clear business communication',
    color: '#059669', // Emerald
  },
  {
    key: 'Medium',
    title: 'Medium Mode',
    level: 2,
    desc: 'Technical operations & enterprise workflows',
    color: '#059669', // Royal Blue
  },
  {
    key: 'Hard',
    title: 'Hard Mode',
    level: 3,
    desc: 'Distributed systems, security & complex syntax',
    color: '#059669', // Amber/Orange
  },
  {
    key: 'Final',
    title: 'Final Mode (Ultimate)',
    level: 4,
    desc: 'Elite certification test for master typists',
    color: '#059669', // Purple/Violet
  },
]

// Get index of difficulty mode
const getModeIndex = (
  mode: string | number | null | undefined
): number => {
  if (typeof mode === 'number') {
    return MODES.findIndex((m) => m.level === mode)
  }

  return MODES.findIndex(
    (m) => m.key.toLowerCase() === mode?.toLowerCase()
  )
}

export function EmployeeTypingTest({ user }: EmployeeTypingTestProps) {
  // Navigation & filter states
  const [activeTab, setActiveTab] = useState<'test' | 'history' | 'rules'>('test')
  const [selectedMode, setSelectedMode] = useState<TypingMode>('Easy')
  const [progress, setProgress] = useState<TypingProgressResponseDto | null>(null)

  const [passages, setPassages] = useState<TypingPassageDto[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [passagesLoading, setPassagesLoading] = useState<boolean>(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'passed' | 'pending'>('all')

  // Password authorization for Final Mode
  const [finalVerifiedPassword, setFinalVerifiedPassword] = useState<string>(
    () => sessionStorage.getItem('zenovix_final_verified_password') || '',
  )
  const [verifyingPassword, setVerifyingPassword] = useState<boolean>(false)
  const [isFinalUnlocked, setIsFinalUnlocked] = useState<boolean>(() =>
    Boolean(sessionStorage.getItem('zenovix_final_verified_password')) || api.isFinalTestUnlocked(user.id),
  )
  const [showPasswordModal, setShowPasswordModal] = useState<boolean>(false)
  const [inputPassword, setInputPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')

  // History state & Daily typing time
  const [history, setHistory] = useState<TypingAttemptDto[]>([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [historyPage, setHistoryPage] = useState(1)
  const [historyTotal, setHistoryTotal] = useState(0)
  const [selectedHistoryDate, setSelectedHistoryDate] = useState<string>(today())
  const [historyViewMode, setHistoryViewMode] = useState<'date' | 'all'>('date')

  // Active Session state
  const [activeSession, setActiveSession] = useState<TypingTestDto | null>(null)
  const [typedText, setTypedText] = useState('')
  const [isTestActive, setIsTestActive] = useState(false)
  const [startTime, setStartTime] = useState<number | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState<number>(180)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [testResult, setTestResult] = useState<TypingResultDto | null>(null)
  const [bannerMessage, setBannerMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null)

  // Refs for instantaneous typing capture & eliminating stale closures
  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const passageContainerRef = useRef<HTMLDivElement | null>(null)
  const activeCharRef = useRef<HTMLSpanElement | null>(null)
  const timerIntervalRef = useRef<number | null>(null)
  const typedTextRef = useRef<string>('')
  const startTimeRef = useRef<number | null>(null)

  // Accurate multi-source passed count calculation per mode
  const getPassedCountForMode = useCallback(
    (modeKey: TypingMode, modeLevel: number): number => {
      // 1. If higher level is already unlocked in progress, prior levels are passed (at least 3)
      const currentRankIndex = getModeIndex(progress?.currentUnlockedMode)
      const isPastLevel = currentRankIndex >= modeLevel // e.g. current is Hard (level 3, index 2) -> Easy & Medium are done

      // 2. Direct count from progress response
      let countFromProgress = 0
      if (modeKey === 'Easy') {
        countFromProgress =
          progress?.easyPassedCount ?? (progress as any)?.easyPassed ?? 0
      } else if (modeKey === 'Medium') {
        countFromProgress =
          progress?.mediumPassedCount ?? (progress as any)?.mediumPassed ?? 0
      } else if (modeKey === 'Hard') {
        countFromProgress =
          progress?.hardPassedCount ?? (progress as any)?.hardPassed ?? 0
      } else if (modeKey === 'Final') {
        countFromProgress = progress?.finalCompleted ? 1 : ((progress as any)?.finalPassedCount ?? 0)
      }

      // 3. Count from currently loaded passages if this mode is selected
      let countFromLoadedPassages = 0
      if (selectedMode === modeKey && passages && passages.length > 0) {
        countFromLoadedPassages = passages.filter((p) => p.hasPassed).length
      }

      // 4. Count from history attempts with passed === true for this mode
      const historyPassedIds = new Set<number>()
      history.forEach((att) => {
        if (att.passed) {
          const matchMode =
            att.mode === modeKey ||
            att.mode === modeLevel ||
            String(att.mode).toLowerCase() === modeKey.toLowerCase() ||
            String(att.mode) === String(modeLevel)
          if (matchMode && att.passageId != null) {
            historyPassedIds.add(att.passageId)
          }
        }
      })
      const countFromHistory = historyPassedIds.size

      // 5. Rank-based guarantee
      const countFromRank = isPastLevel ? (modeKey === 'Final' ? 1 : 3) : 0

      return Math.max(countFromProgress, countFromLoadedPassages, countFromHistory, countFromRank)
    },
    [progress, selectedMode, passages, history],
  )

  // Hard mode completed check -> Warning sign: Final Typing Test Due
  const hardPassedCount = getPassedCountForMode('Hard', 3)
  const isHardCompleted =
    hardPassedCount >= 3 ||
    (progress?.hardPassedCount ?? 0) >= 3 ||
    getModeIndex(progress?.currentUnlockedMode) >= 3

  const isFinalAuthorized =
    Boolean(finalVerifiedPassword) || Boolean(progress?.finalCompleted) || isFinalUnlocked

  const isFinalTestDue =
    isHardCompleted &&
    !isFinalAuthorized &&
    !progress?.finalCompleted


  const filteredPassages = useMemo(() => {
    return passages.filter((p) => {
      const matchesSearch =
        !searchQuery ||
        p.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.content.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'passed' && p.hasPassed) ||
        (statusFilter === 'pending' && !p.hasPassed)

      return matchesSearch && matchesStatus
    })
  }, [passages, searchQuery, statusFilter])


const isModeUnlocked = useCallback(
  (mode: TypingMode): boolean => {
    if (!progress) return mode === 'Easy'

    const currentIndex = getModeIndex(progress.currentUnlockedMode )
    const targetIndex = getModeIndex(mode)

    return targetIndex !== -1 && targetIndex <= (currentIndex >= 0 ? currentIndex : 0)
  },
  [progress],
)


  // Check if a mode is unlocked
  // const isModeUnlocked = useCallback(
  //   (mode: TypingMode): boolean => {
  //     if (!progress) return mode === 'Easy'
  //     const order: TypingMode[] = ['Easy', 'Medium', 'Hard', 'Final']
  //     const currentIndex = order.indexOf(progress.currentUnlockedMode as TypingMode)
  //     const targetIndex = order.indexOf(mode)
  //     return targetIndex <= (currentIndex >= 0 ? currentIndex : 0)
  //   },
  //   [progress],
  // )

  // Load progress
const loadProgress = useCallback(async () => {
  try {
    const p = await api.getTypingProgress()
    setProgress(p)

    if (p?.currentUnlockedMode != null) {
      setSelectedMode((prev) => {
        const maxUnlocked = getModeIndex(p.currentUnlockedMode)
        const current = getModeIndex(prev)

        if (maxUnlocked < 0) return prev

        return current <= maxUnlocked
          ? prev
          : MODES[maxUnlocked].key
      })
    }
  } catch (error) {
    console.error('Failed to load typing progress:', error)
  } finally {
    setLoading(false)
  }
}, [])

  // Load passages for selected mode
  const loadPassages = useCallback(async (mode: TypingMode) => {
    setPassagesLoading(true)
    try {
      const list = await api.getTypingPassages(mode)
      setPassages(list)
    } catch (e) {
      setBannerMessage({
        type: 'error',
        text: e instanceof Error ? e.message : 'Failed to load passages for ' + mode,
      })
    } finally {
      setPassagesLoading(false)
    }
  }, [])

  // Load history
  const loadHistory = useCallback(async (page = 1) => {
    setHistoryLoading(true)
    try {
      const res = await api.getTypingHistory(page, 15)
      setHistory(res.items || [])
      setHistoryTotal(res.totalCount || 0)
      setHistoryPage(page)
    } catch {
      // ignore
    } finally {
      setHistoryLoading(false)
    }
  }, [])

  // Initial load
  useEffect(() => {
    void loadProgress()
  }, [loadProgress])

  // Load passages on mode change
  useEffect(() => {
    if (activeTab === 'test') {
      void loadPassages(selectedMode)
    }
  }, [selectedMode, activeTab, loadPassages])

  // Load history on tab switch
  useEffect(() => {
    if (activeTab === 'history') {
      void loadHistory(1)
    }
  }, [activeTab, loadHistory])

  // Auto-focus input when test starts
  useEffect(() => {
    if (isTestActive && inputRef.current) {
      inputRef.current.focus()
    }
  }, [isTestActive])

  // Instant auto-scroll of active cursor into view without layout thrashing
  useEffect(() => {
    if (!activeCharRef.current || !passageContainerRef.current) return
    const container = passageContainerRef.current
    const element = activeCharRef.current
    const elemTop = element.offsetTop - container.offsetTop

    if (elemTop > container.scrollTop + container.clientHeight - 48) {
      container.scrollTop = elemTop - 24
    } else if (elemTop < container.scrollTop + 16) {
      container.scrollTop = Math.max(0, elemTop - 16)
    }
  }, [typedText.length])

  // Timer loop with stale-closure protection
  useEffect(() => {
    if (isTestActive && !testResult) {
      timerIntervalRef.current = window.setInterval(() => {
        setRemainingSeconds((prev) => {
          if (prev <= 1) {
            // Time expired -> trigger auto submit with the actual typed text
            if (timerIntervalRef.current) {
              clearInterval(timerIntervalRef.current)
              timerIntervalRef.current = null
            }
            void handleSubmitTest(true, typedTextRef.current)
            return 0
          }
          return prev - 1
        })
      }, 1000)
    } else {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }
    }

    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }
    }
  }, [isTestActive, testResult])

  // Verify Admin Password before selecting passage
  const handleVerifyFinalPassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    setPasswordError('')
    const trimmed = inputPassword.trim().toUpperCase()
    if (!trimmed) {
      setPasswordError('Please enter the authorization password provided by your admin.')
      return
    }

    setVerifyingPassword(true)
    try {
      const res = await api.verifyFinalPassword(trimmed, user.id)
      if (res.valid) {
        setFinalVerifiedPassword(trimmed)
        sessionStorage.setItem('zenovix_final_verified_password', trimmed)
        setIsFinalUnlocked(true)
        setShowPasswordModal(false)
        setInputPassword('')
        setPasswordError('')
        setBannerMessage({
          type: 'success',
          text: '✓ Authorization verified! You can now select any of the 15 final phrases to begin your test.',
        })
      } else {
        setPasswordError(
          res.message || 'Invalid or expired password. Please request a fresh code from your Administrator.',
        )
      }
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Invalid or expired authorization password.')
    } finally {
      setVerifyingPassword(false)
    }
  }

  // Start test session
  const handleStartTest = async (passage: TypingPassageDto) => {
    setLoading(true)
    setBannerMessage(null)
    try {
      let sess: TypingTestDto
      const isFinal =
        selectedMode === 'Final' ||
        passage.difficultyMode === 'Final' ||
        String(passage.difficultyMode) === '4'

      if (isFinal) {
        if (!finalVerifiedPassword && !progress?.finalCompleted) {
          setShowPasswordModal(true)
          setBannerMessage({
            type: 'error',
            text: 'Please verify your authorization password before selecting a Final passage.',
          })
          setLoading(false)
          return
        }
        sess = await api.startFinalTestWithPassword(
          passage.id,
          finalVerifiedPassword || 'FINAL_UNLOCKED',
        )
      } else {
        sess = await api.startTypingSession(passage.id)
      }

      setActiveSession(sess)
      setTypedText('')
      typedTextRef.current = ''
      const now = Date.now()
      setStartTime(now)
      startTimeRef.current = now
      setRemainingSeconds(sess.durationSeconds || passage.durationSeconds || 180)
      setIsTestActive(true)
      setTestResult(null)
    } catch (e) {
      setBannerMessage({
        type: 'error',
        text: e instanceof Error ? e.message : 'Could not initialize typing session',
      })
    } finally {
      setLoading(false)
    }
  }

  // Cancel / reset current active test
  const handleCancelTest = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current)
      timerIntervalRef.current = null
    }
    setIsTestActive(false)
    setActiveSession(null)
    setTypedText('')
    typedTextRef.current = ''
    setStartTime(null)
    startTimeRef.current = null
    setTestResult(null)
  }

  // Handle typing input with instantaneous responsiveness
  const handleTypingChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (!activeSession || !isTestActive || isSubmitting) return

    const val = e.target.value
    const targetLength = activeSession.content.length

    if (val.length >= targetLength) {
      const sliced = val.slice(0, targetLength)
      setTypedText(sliced)
      typedTextRef.current = sliced
      // Automatically finish and submit when passage ends
      void handleSubmitTest(false, sliced)
      return
    }

    setTypedText(val)
    typedTextRef.current = val
  }

  // Prevent paste & drop (Anti-cheat)
  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    e.preventDefault()
    setBannerMessage({
      type: 'info',
      text: '⚠️ Pasting text is strictly disabled. Please type the passage manually.',
    })
  }

  // Submit test for server validation
  const handleSubmitTest = async (_timeout = false, explicitText?: string) => {
    if (!activeSession || isSubmitting) return
    setIsSubmitting(true)
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current)
      timerIntervalRef.current = null
    }

    const finalTyped = explicitText !== undefined ? explicitText : typedTextRef.current
    const effectiveStart = startTimeRef.current || startTime
    const elapsedSeconds = effectiveStart
      ? Math.max(1, (Date.now() - effectiveStart) / 1000)
      : Math.max(1, 180 - remainingSeconds)

    try {
      const result = await api.submitTypingAttempt({
        sessionId: activeSession.sessionId,
        typedText: finalTyped,
        clientDurationSeconds: Math.round(elapsedSeconds),
      })

      setTestResult(result)
      setIsTestActive(false)

      // Refresh progress & passage list & history
      void loadProgress()
      void loadPassages(selectedMode)
      void loadHistory(1)
    } catch (e) {
      setBannerMessage({
        type: 'error',
        text: e instanceof Error ? e.message : 'Failed to submit typing attempt for verification',
      })
      setIsTestActive(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  // Live typing speed and accuracy calculations (Industry Standard)
  const liveStats = useMemo(() => {
    if (!activeSession) {
      return {
        grossWpm: 0,
        wpm: 0,
        netWpm: 0,
        accuracy: 100,
        correctChars: 0,
        typedChars: 0,
        errors: 0,
        progressPct: 0,
      }
    }

    const original = activeSession.content
    let correct = 0
    let errors = 0
    const typedLen = typedText.length

    for (let i = 0; i < typedLen; i++) {
      if (i < original.length && typedText[i] === original[i]) {
        correct++
      } else {
        errors++
      }
    }

    // Elapsed time calculation
    const effectiveStart = startTimeRef.current || startTime
    const elapsedSec = effectiveStart ? Math.max(0.5, (Date.now() - effectiveStart) / 1000) : 1
    const elapsedMin = elapsedSec / 60

    // Standard Industry Typing Formula:
    // 1 Word = 5 keystrokes
    // Gross WPM (Raw speed) = (Total Keystrokes / 5) / (Time in Minutes)
    const grossWpm = elapsedMin > 0 ? Math.round((typedLen / 5) / elapsedMin) : 0

    // Net WPM (Net speed accounting for accuracy/errors) =
    // (Correct Keystrokes / 5) / (Time in Minutes)
    const netWpm = elapsedMin > 0 ? Math.max(0, Math.round((correct / 5) / elapsedMin)) : 0

    // Accuracy % = (Correct Keystrokes / Total Keystrokes) * 100
    const accuracy = typedLen > 0 ? Math.round((correct / typedLen) * 100) : 100

    const progressPct =
      original.length > 0 ? Math.min(100, Math.round((typedLen / original.length) * 100)) : 0

    return {
      grossWpm,
      wpm: grossWpm,
      netWpm,
      accuracy,
      correctChars: correct,
      typedChars: typedLen,
      errors,
      progressPct,
    }
  }, [activeSession, typedText, startTime])

  // Count passed in current mode
  const currentModePassedCount = useMemo(() => {
    return passages.filter((p) => p.hasPassed).length
  }, [passages])

  // Daily statistics calculation for "My Attempts" tab
  const dayAttempts = useMemo(() => {
    return history.filter((att) => {
      const raw = att.completedAtUtc || att.createdAtUtc || att.date
      if (!raw) return false
      return raw.startsWith(selectedHistoryDate)
    })
  }, [history, selectedHistoryDate])

  const totalDaySeconds = useMemo(() => {
    return dayAttempts.reduce((sum, att) => sum + (att.timeTakenSeconds || 0), 0)
  }, [dayAttempts])

  const highestDayWpm = useMemo(() => {
    return dayAttempts.length > 0 ? Math.max(...dayAttempts.map((a) => a.wpm || 0)) : 0
  }, [dayAttempts])

  const dayPassedCount = useMemo(() => {
    return dayAttempts.filter((a) => a.passed).length
  }, [dayAttempts])

  const dayAvgAccuracy = useMemo(() => {
    if (dayAttempts.length === 0) return 0
    const sum = dayAttempts.reduce((acc, a) => acc + (a.accuracy || 0), 0)
    return Math.round(sum / dayAttempts.length)
  }, [dayAttempts])

  
  // Pick random passage
  const handleRandomPassage = () => {
    if (passages.length === 0) return
    const unpassed = passages.filter((p) => !p.hasPassed)
    const pool = unpassed.length > 0 ? unpassed : passages
    const rand = pool[Math.floor(Math.random() * pool.length)]
    void handleStartTest(rand)
  }

  // High-performance character rendering (instantaneous 60+ FPS without layout lag)
  const renderPassageCharacters = () => {
    if (!activeSession) return null
    const original = activeSession.content
    const typedLen = typedText.length
    const chars: React.ReactNode[] = []

    // 1. Typed characters up to cursor (color matching)
    for (let i = 0; i < typedLen; i++) {
      const expectedChar = original[i]
      const isCorrect = typedText[i] === expectedChar
      chars.push(
        <span
          key={i}
          className={`typing-char ${isCorrect ? 'char-correct' : 'char-error'}`}
        >
          {!isCorrect && expectedChar === ' ' ? '␣' : expectedChar}
        </span>,
      )
    }

    // 2. Active cursor character
    if (typedLen < original.length) {
      chars.push(
        <span
          key={typedLen}
          ref={activeCharRef}
          className="typing-char char-current"
        >
          {original[typedLen]}
        </span>,
      )
    }

    // 3. Pending characters rendered as a single unified text span (avoids hundreds of DOM nodes)
    if (typedLen + 1 < original.length) {
      chars.push(
        <span key="pending-tail" className="typing-char char-pending">
          {original.slice(typedLen + 1)}
        </span>,
      )
    }

    return chars
  }

  // Format timer mm:ss
  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60)
    const s = sec % 60
    return `${mins}:${s < 10 ? '0' : ''}${s}`
  }

  return (
    <div className="typing-module-container">
      {/* Top Banner Message */}
      {bannerMessage && (
        <div className={`toast-banner ${bannerMessage.type}`}>
          <div className="toast-content">
            {bannerMessage.type === 'success' && <CheckCircleIcon size={18} />}
            {bannerMessage.type === 'error' && <AlertCircleIcon size={18} />}
            {bannerMessage.type === 'info' && <AwardIcon size={18} />}
            <span>{bannerMessage.text}</span>
          </div>
          <button
            type="button"
            className="toast-close"
            onClick={() => setBannerMessage(null)}
            aria-label="Dismiss banner"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header & Sub-Navigation */}
      <div className="typing-header-card">
        <div className="typing-header-left">
          <div className="typing-badge-icon">
            <KeyboardIcon size={24} />
          </div>
          <div>
            <h2>Employee Typing Speed Test & Certification</h2>
            <p>
              Pass <strong>3 distinct passages</strong> per level with at least <strong>45 WPM</strong> speed &amp;{' '}
              <strong>97% accuracy</strong> to unlock the next mode!
            </p>
          </div>
        </div>

        <div className="typing-header-tabs">
          <button
            type="button"
            className={`tab-pill ${activeTab === 'test' ? 'active' : ''}`}
            onClick={() => {
              if (isTestActive) {
                if (window.confirm('Cancel active test session?')) {
                  handleCancelTest()
                  setActiveTab('test')
                }
              } else {
                setActiveTab('test')
              }
            }}
          >
            <KeyboardIcon size={15} />
            <span>Passage Tests</span>
          </button>
          <button
            type="button"
            className={`tab-pill ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => {
              if (isTestActive) {
                if (window.confirm('Cancel active test session?')) {
                  handleCancelTest()
                  setActiveTab('history')
                }
              } else {
                setActiveTab('history')
              }
            }}
          >
            <TimerIcon size={15} />
            <span>My Attempts</span>
          </button>
          <button
            type="button"
            className={`tab-pill ${activeTab === 'rules' ? 'active' : ''}`}
            onClick={() => setActiveTab('rules')}
          >
            <AwardIcon size={15} />
            <span>Rules &amp; Criteria</span>
          </button>
        </div>
      </div>

      {/* Final Typing Test Due Warning Banner */}
      {isFinalTestDue && (
        <div className="final-test-warning-banner">
          <div className="warning-banner-left">
            <span className="warning-pulse-icon">⚠️</span>
            <div>
              <strong>Final Typing Test Due!</strong>
              <p>
                You have passed Hard Mode! Before starting the Final Typing Test, you must enter the system-generated
                authorization password issued by your Administrator.
              </p>
            </div>
          </div>
          {/* <button
            type="button"
            className="primary unlock-final-btn"
            onClick={() => setShowPasswordModal(true)}
          >
            <KeyIcon size={16} />
            <span>Enter Admin Password</span>
          </button> */} 
        </div>
      )}

      {/* Progression Level Stepper */}
      <div className="typing-stepper-card">
        <div className="stepper-title">
          <span>Level Progression Tracker</span>
          {progress?.finalCompleted ? (
            <span className="trophy-badge gold">
              <TrophyIcon size={14} /> Ultimate Master Certified
            </span>
          ) : (
            <span className="stepper-subtext">
              Current Rank: <strong>{progress?.currentUnlockedMode || 'Easy'} Mode</strong>
            </span>
          )}
        </div>

        <div className="stepper-modes-row">
          {MODES.map((m) => {
            const unlocked = isModeUnlocked(m.key)
            const isSelected = selectedMode === m.key
            const isCurrentRank = progress?.currentUnlockedMode === m.key

            // Get passed count for this mode using comprehensive multi-source helper
            const passedCount = getPassedCountForMode(m.key, m.level)
            const isPassedRequirement =
              m.key === 'Final' ? Boolean(progress?.finalCompleted || passedCount >= 1) : passedCount >= 3
            const isThisFinalDue = m.key === 'Final' && isFinalTestDue

            return (
              <div
                key={m.key}
                className={`mode-stepper-item ${isSelected ? 'selected' : ''} ${
                  unlocked ? 'unlocked' : 'locked'
                } ${isPassedRequirement ? 'completed' : ''} ${isThisFinalDue ? 'final-due' : ''}`}
                onClick={() => {
                  if (unlocked && !isTestActive) {
                    if (isThisFinalDue) {
                      setShowPasswordModal(true)
                    } else {
                      setSelectedMode(m.key)
                    }
                  }
                }}
              >
                <div className="mode-stepper-header">
                  <div
                    className="mode-icon-circle"
                    style={{
                      backgroundColor: isThisFinalDue
                        ? '#d97706'
                        : isPassedRequirement
                        ? '#059669'
                        : unlocked
                        ? m.color
                        : '#94a3b8',
                    }}
                  >
                    {isPassedRequirement ? (
                      <CheckIcon size={16} />
                    ) : isThisFinalDue ? (
                      <KeyIcon size={16} />
                    ) : unlocked ? (
                      <UnlockIcon size={16} />
                    ) : (
                      <LockIcon size={16} />
                    )}
                  </div>
                  <div>
                    <strong className="mode-title-text">{m.title}</strong>
                    <span className="mode-status-pill">
                      {isPassedRequirement
                        ? 'Completed ✓'
                        : isThisFinalDue
                        ? ' Password Required'
                        : unlocked
                        ? `${passedCount} / ${m.key === 'Final' ? '1' : '3'} Passed`
                        : 'Locked'}
                    </span>
                  </div>
                </div>

                <div className="mode-progress-bar-track">
                  <div
                    className="mode-progress-bar-fill"
                    style={{
                      width: `${Math.min(
                        100,
                        m.key === 'Final' ? (passedCount >= 1 ? 100 : 0) : (passedCount / 3) * 100,
                      )}%`,
                      backgroundColor: m.color,
                    }}
                  />
                </div>

                <p className="mode-desc-text">{m.desc}</p>

                {isCurrentRank && <span className="active-rank-indicator">Active Stage</span>}
              </div>
            )
          })}
        </div>
      </div>

      {/* ACTIVE TEST FULL-SCREEN OR FOCUSED MODAL */}
      {isTestActive && activeSession && (
        <div className="typing-active-test-overlay">
          <div className="typing-test-window">
            {/* Top Test HUD */}
            <div className="typing-test-hud">
              <div className="hud-left">
                <span className="hud-mode-chip" style={{ backgroundColor: MODES.find((m) => m.key === selectedMode)?.color }}>
                  {selectedMode} Mode
                </span>
                <span className="hud-title">{activeSession.title || `Passage #${activeSession.passageId}`}</span>
                <span className="hud-target-pill">Target: ≥45 WPM &amp; ≥97% Acc</span>
              </div>

              <div className="hud-metrics">
                <div className={`metric-box timer-box ${remainingSeconds <= 30 ? 'pulse-alert' : ''}`}>
                  <TimerIcon size={16} />
                  <div>
                    <span className="metric-label">Time Remaining</span>
                    <strong className="metric-val">{formatTimer(remainingSeconds)}</strong>
                  </div>
                </div>

               <div className="metric-box">
  <span className="metric-label">Gross Speed</span>
  <strong className="metric-val">
    {liveStats.wpm} <small>WPM</small>
  </strong>
</div>

<div className="metric-box">
  <span className="metric-label">Net Speed</span>
  <strong className="metric-val">
    {liveStats.netWpm} <small>WPM</small>
  </strong>
</div>

                <div className="metric-box">
                  <span className="metric-label">Accuracy</span>
                  <strong
                    className="metric-val"
                    style={{
                      color: liveStats.accuracy >= 97 ? '#059669' : liveStats.accuracy >= 90 ? '#d97706' : '#dc2626',
                    }}
                  >
                    {liveStats.accuracy}%
                  </strong>
                </div>

                <div className="metric-box">
                  <span className="metric-label">Errors</span>
                  <strong className="metric-val text-red">{liveStats.errors}</strong>
                </div>

                <button
                  type="button"
                  className="secondary cancel-test-btn"
                  onClick={handleCancelTest}
                  title="Abandon test session"
                >
                  <CloseIcon size={16} />
                  <span>Exit</span>
                </button>
              </div>
            </div>

            {/* Overall Progress Indicator */}
            <div className="test-overall-progress">
              <div
                className="test-progress-fill"
                style={{ width: `${liveStats.progressPct}%` }}
              />
            </div>

            {/* Passage Display Box with character matching */}
            <div
              className="typing-passage-box"
              ref={passageContainerRef}
              onClick={() => inputRef.current?.focus()}
            >
              <div className="typing-passage-content">{renderPassageCharacters()}</div>
            </div>

            {/* Typing Capture Input (Controlled & Anti-Cheat) */}
            <div className="typing-input-area">
              <textarea
                ref={inputRef}
                value={typedText}
                onChange={handleTypingChange}
                onPaste={handlePaste}
                onCopy={(e) => e.preventDefault()}
                onCut={(e) => e.preventDefault()}
                onDrop={(e) => e.preventDefault()}
                placeholder="Start typing the passage here... Keep going until the passage ends or timer expires!"
                className="typing-textarea"
                rows={3}
                spellCheck={false}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                disabled={isSubmitting}
              />

              <div className="typing-input-footer">
                <span className="anti-cheat-note">
                  🔒 Server-Side Validated Session • Copy/Paste disabled • Timer auto-submits on expiration
                </span>

                <div className="test-actions-right">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      if (activeSession) {
                        void handleStartTest({
                          id: activeSession.passageId,
                          title: activeSession.title,
                          content: activeSession.content,
                          wordCount: 0,
                          difficultyMode: activeSession.difficultyMode,
                          durationSeconds: activeSession.durationSeconds,
                        })
                      }
                    }}
                    disabled={isSubmitting}
                  >
                    <RefreshIcon size={14} />
                    <span>Restart Test</span>
                  </button>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => handleSubmitTest(false)}
                    disabled={typedText.length === 0 || isSubmitting}
                  >
                    {isSubmitting ? 'Evaluating...' : 'Submit Now'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TEST RESULT MODAL */}
      {testResult && (
        <div className="modal-backdrop">
          <div className="modal-card typing-result-modal">
            <div className={`result-modal-header ${testResult.passed ? 'passed-header' : 'failed-header'}`}>
              <div className="result-icon-large">
                {testResult.passed ? <TrophyIcon size={40} /> : <AlertCircleIcon size={40} />}
              </div>
              <h3>{testResult.passed ? '🎉 Congratulations! You Passed!' : 'Needs Improvement - Try Again'}</h3>
              <p className="result-submsg">{testResult.message}</p>
            </div>

            <div className="result-modal-body">
              {/* Target Comparison Grid */}
              <div className="result-metrics-grid">
                <div className={`result-metric-card ${testResult.wpm >= 45 ? 'met' : 'unmet'}`}>
                  <span className="metric-title">Net Speed</span>
                  <div className="metric-large-num">
                    <strong>{testResult.wpm}</strong> <small>WPM</small>
                  </div>
                  <span className="metric-target">Target: ≥ 45 WPM {testResult.wpm >= 45 ? '✓' : '✗'}</span>
                </div>

                <div className={`result-metric-card ${testResult.accuracy >= 97 ? 'met' : 'unmet'}`}>
                  <span className="metric-title">Accuracy</span>
                  <div className="metric-large-num">
                    <strong>{testResult.accuracy}%</strong>
                  </div>
                  <span className="metric-target">Target: ≥ 97% {testResult.accuracy >= 97 ? '✓' : '✗'}</span>
                </div>

                <div className="result-metric-card">
                  <span className="metric-title">Time Taken</span>
                  <div className="metric-large-num">
                    <strong>{testResult.timeTakenSeconds}s</strong>
                  </div>
                  <span className="metric-target">Total Characters: {testResult.totalCharactersTyped}</span>
                </div>

                <div className="result-metric-card">
                  <span className="metric-title">Accuracy Breakdown</span>
                  <div className="metric-large-num">
                    <span className="text-green">{testResult.correctCharacters}</span> /{' '}
                    <span className="text-red">{testResult.errorCount} err</span>
                  </div>
                  <span className="metric-target">
                    Mode Progress: {testResult.distinctPassagesPassedInMode} / {selectedMode === 'Final' ? '1' : '3'}
                  </span>
                </div>
              </div>

              {/* Unlock Announcement Banner */}
              {testResult.nextModeUnlocked && (
                <div className="unlock-announcement-banner">
                  <AwardIcon size={24} />
                  <div>
                    <strong>Level Unlocked: {testResult.nextMode} Mode is Now Available!</strong>
                    <p>
                      You have passed 3 distinct passages in {selectedMode} Mode with flying colors. Keep up the momentum!
                    </p>
                  </div>
                </div>
              )}

              {/* Ultimate Trophy Banner */}
              {testResult.finalCompleted && (
                <div className="ultimate-trophy-banner">
                  <TrophyIcon size={32} />
                  <div>
                    <strong>🏆 ULTIMATE TYPING SPEED TEST MASTERED!</strong>
                    <p>
                      You have successfully passed the final frontier of the Zenovix Typing Speed Challenge. Excellent
                      fingertip mastery and keyboard dexterity!
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setTestResult(null)
                  setActiveSession(null)
                }}
              >
                Back to Passages
              </button>

              <button
                type="button"
                className="primary"
                onClick={() => {
                  setTestResult(null)
                  if (activeSession) {
                    void handleStartTest({
                      id: activeSession.passageId,
                      title: activeSession.title,
                      content: activeSession.content,
                      wordCount: 0,
                      difficultyMode: activeSession.difficultyMode,
                      durationSeconds: activeSession.durationSeconds,
                    })
                  }
                }}
              >
                Retry This Passage
              </button>

              <button
                type="button"
                className="primary"
                style={{ backgroundColor: '#059669' }}
                onClick={() => {
                  setTestResult(null)
                  handleRandomPassage()
                }}
              >
                Try Next / Random Passage
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN PASSWORD VERIFICATION MODAL FOR FINAL TEST */}
      {showPasswordModal && (
        <div className="modal-backdrop">
          <div className="modal-card" style={{ maxWidth: '480px', textAlign: 'center', padding: '28px 24px' }}>
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: '#fef3c7',
                color: '#d97706',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 14px',
              }}
            >
              <KeyIcon size={28} />
            </div>

            <h3 style={{ margin: '0 0 8px', fontSize: '20px', fontWeight: 800 }}>
              Final Typing Test Authorization
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#64748b', lineHeight: 1.5 }}>
              Enter the authorization password generated by your Administrator to unlock the Final Mode passage selection.
            </p>

            <form onSubmit={handleVerifyFinalPassword}>
              <div style={{ marginBottom: '18px' }}>
                <input
                  type="text"
                  autoFocus
                  value={inputPassword}
                  onChange={(e) => {
                    setInputPassword(e.target.value.toUpperCase())
                    setPasswordError('')
                  }}
                  placeholder="e.g. 8A3F1B2C"
                  style={{
                    width: '100%',
                    height: '50px',
                    fontSize: '20px',
                    fontWeight: 'bold',
                    textAlign: 'center',
                    letterSpacing: '3px',
                    fontFamily: 'monospace',
                    borderRadius: '10px',
                    border: passwordError ? '2px solid #ef4444' : '2px solid #cbd5e1',
                    outline: 'none',
                    boxSizing: 'border-box',
                    backgroundColor: '#f8fafc',
                  }}
                  disabled={verifyingPassword}
                />
                {passwordError && (
                  <p
                    style={{
                      margin: '8px 0 0',
                      fontSize: '12px',
                      color: '#ef4444',
                      textAlign: 'left',
                      lineHeight: 1.4,
                    }}
                  >
                    ⚠️ {passwordError}
                  </p>
                )}
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setShowPasswordModal(false)
                    setPasswordError('')
                    setInputPassword('')
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="primary"
                  style={{ backgroundColor: '#7c3aed', padding: '10px 20px' }}
                  disabled={!inputPassword.trim() || verifyingPassword}
                >
                  <KeyIcon size={16} />
                  <span>{verifyingPassword ? 'Verifying...' : 'Verify & Unlock Passages'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 1: PASSAGE TESTS LIST */}
      {activeTab === 'test' && (
        <div className="typing-passages-section">
          {/* WINDOW BEFORE PASSAGE SELECTION: If in Final Mode and not yet verified */}
          {selectedMode === 'Final' && isHardCompleted && !finalVerifiedPassword && !progress?.finalCompleted ? (
            <div className="final-auth-window-container">
              <div className="final-auth-window-card">
                <div className="final-auth-window-header">
                  <div className="final-auth-badge-icon">
                    <KeyIcon size={32} />
                  </div>
                  <h3>Final Typing Test — Administrative Authorization</h3>
                  <p>
                    Congratulations on completing Hard Mode! The Final Typing Test is your master speed certification.
                    Before you can view and select your final test passage, you must verify the authorization password
                    provided by your Administrator.
                  </p>
                </div>

                <div className="final-auth-steps-row">
                  <div className="auth-step-item active">
                    <span className="step-circle">1</span>
                    <div>
                      <strong>Enter Admin Password</strong>
                      <small>Verification Required</small>
                    </div>
                  </div>
                  <div className="auth-step-arrow">→</div>
                  <div className="auth-step-item pending">
                    <span className="step-circle">2</span>
                    <div>
                      <strong>Select Passage</strong>
                      <small>15 Master Phrases</small>
                    </div>
                  </div>
                  <div className="auth-step-arrow">→</div>
                  <div className="auth-step-item pending">
                    <span className="step-circle">3</span>
                    <div>
                      <strong>Pass Master Test</strong>
                      <small>≥45 WPM &amp; ≥97% Acc</small>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleVerifyFinalPassword} className="final-auth-form">
                  <div className="final-auth-input-group">
                    <label htmlFor="final-auth-password" style={{ display: 'block', fontWeight: 600, marginBottom: '8px', fontSize: '14px', color: '#1e293b' }}>
                      Enter Admin-Generated Authorization Code
                    </label>
                    <input
                      id="final-auth-password"
                      type="text"
                      autoFocus
                      value={inputPassword}
                      onChange={(e) => {
                        setInputPassword(e.target.value.toUpperCase())
                        setPasswordError('')
                      }}
                      placeholder="e.g. 8A3F1B2C"
                      className="final-auth-code-input"
                      disabled={verifyingPassword}
                      style={{
                        width: '100%',
                        maxWidth: '360px',
                        height: '52px',
                        fontSize: '22px',
                        fontWeight: 'bold',
                        textAlign: 'center',
                        letterSpacing: '4px',
                        fontFamily: 'monospace',
                        borderRadius: '10px',
                        border: passwordError ? '2px solid #ef4444' : '2px solid #cbd5e1',
                        outline: 'none',
                        boxSizing: 'border-box',
                        backgroundColor: '#ffffff',
                      }}
                    />
                    {passwordError && (
                      <p style={{ margin: '8px auto 0', maxWidth: '360px', fontSize: '13px', color: '#ef4444', textAlign: 'center', fontWeight: 500 }}>
                        ⚠️ {passwordError}
                      </p>
                    )}
                  </div>

                  <div className="final-auth-instructions" style={{ margin: '14px auto', maxWidth: '480px', background: '#f8fafc', padding: '10px 16px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px', color: '#64748b' }}>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <AlertCircleIcon size={16} />
                      <span>
                        <strong>Need code?</strong> Ask your Admin to click <strong>"Generate Password"</strong> on their <strong>Typing Logs</strong> dashboard to obtain your active 24-hour code.
                      </span>
                    </div>
                  </div>

                  <div className="final-auth-actions" style={{ marginTop: '16px' }}>
                    <button
                      type="submit"
                      className="primary final-auth-submit-btn"
                      disabled={!inputPassword.trim() || verifyingPassword}
                      style={{
                        padding: '12px 28px',
                        fontSize: '14px',
                        fontWeight: 700,
                        backgroundColor: '#7c3aed',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <KeyIcon size={18} />
                      <span>{verifyingPassword ? 'Verifying with Server...' : 'Verify Password & Unlock Passages'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <>
              {/* Authorized Badge for Final Mode
              {selectedMode === 'Final' && finalVerifiedPassword && (
                <div
                  className="final-authorized-banner"
                  style={{
                    background: '#f0fdf4',
                    border: '1px solid #86efac',
                    borderRadius: '10px',
                    padding: '12px 18px',
                    marginBottom: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#166534' }}>
                    <CheckCircleIcon size={20} />
                    <span style={{ fontSize: '13px' }}>
                      <strong>Authorization Confirmed:</strong> Code <code>{finalVerifiedPassword}</code> verified by server.
                      Select any of the 15 final phrases below to start your test!
                    </span>
                  </div>
                  <button
                    type="button"
                    className="secondary"
                    style={{ padding: '4px 10px', fontSize: '11px' }}
                    onClick={() => {
                      setFinalVerifiedPassword('')
                      sessionStorage.removeItem('zenovix_final_verified_password')
                    }}
                  >
                    Change Code
                  </button>
                </div>
              )} */}

              {/* Controls Bar */}
              <div className="passages-control-bar">
                <div className="passages-mode-info">
                  <h3 style={{ color: MODES.find((m) => m.key === selectedMode)?.color }}>
                    {selectedMode} Mode Phrases (15 Total)
                  </h3>
                  <p>
                    Select any phrase below to test your speed. You need <strong>3 distinct passes</strong> with ≥45 WPM &amp; ≥97%
                    Accuracy to advance.
                    <span className="mode-passed-counter">
                      ({currentModePassedCount} / 3 Completed in {selectedMode})
                    </span>
                  </p>
                </div>

                <div className="passages-actions-group">
                  <div className="search-box">
                    <SearchIcon size={16} />
                    <input
                      type="text"
                      placeholder="Search phrases..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    {searchQuery && (
                      <button type="button" className="clear-btn" onClick={() => setSearchQuery('')}>
                        ✕
                      </button>
                    )}
                  </div>

                  <select
                    className="filter-select"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as any)}
                  >
                    <option value="all">All Phrases ({passages.length})</option>
                    <option value="pending">Pending ({passages.filter((p) => !p.hasPassed).length})</option>
                    <option value="passed">Passed ({passages.filter((p) => p.hasPassed).length})</option>
                  </select>

                  <button
                    type="button"
                    className="primary quick-test-btn"
                    onClick={handleRandomPassage}
                    disabled={passages.length === 0}
                  >
                    <KeyboardIcon size={16} />
                    <span>Quick Random Test</span>
                  </button>
                </div>
              </div>

              {/* Passage Grid */}
              {passagesLoading ? (
                <div className="loading-state">
                  <div className="spinner" />
                  <p>Loading {selectedMode} mode passages from server...</p>
                </div>
              ) : filteredPassages.length === 0 ? (
                <div className="empty-state-card">
                  <AlertCircleIcon size={32} />
                  <h4>No passages found</h4>
                  <p>No phrases matched your search filter "{searchQuery}". Clear filter to view all 15 passages.</p>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => {
                      setSearchQuery('')
                      setStatusFilter('all')
                    }}
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="passages-grid">
                  {filteredPassages.map((p, idx) => {
                    const passageNumber = idx + 1
                    return (
                      <div key={p.id} className={`passage-card ${p.hasPassed ? 'passed' : ''}`}>
                        <div className="passage-card-header">
                          <span className="passage-index-badge">#{passageNumber}</span>
                          <strong className="passage-card-title">{p.title || `Phrase ${passageNumber}`}</strong>
                          {p.hasPassed ? (
                            <span className="status-badge passed">Passed ✓</span>
                          ) : (
                            <span className="status-badge pending">Not Started</span>
                          )}
                        </div>

                        <p className="passage-snippet">"{p.content}"</p>

                        <div className="passage-card-meta">
                          <span>{p.wordCount || p.content.split(/\s+/).length} words</span>
                          <span>•</span>
                          <span>~{Math.round((p.durationSeconds || 180) / 60)} min limit</span>
                          <span>•</span>
                          <span>Target: 45 WPM</span>
                        </div>

                        <div className="passage-card-footer">
                          <button
                            type="button"
                            className={p.hasPassed ? 'secondary test-start-btn' : 'primary test-start-btn'}
                            onClick={() => handleStartTest(p)}
                            disabled={loading}
                          >
                            <KeyboardIcon size={15} />
                            <span>{p.hasPassed ? 'Retake / Practice' : 'Start Speed Test'}</span>
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: MY ATTEMPTS HISTORY */}
      {activeTab === 'history' && (
        <div className="typing-history-section">
          <div className="history-header">
            <div>
              <h3>Typing Attempt History</h3>
              <p>Review your speed tests, timestamps, and pass/fail records.</p>
            </div>
            <button
              type="button"
              className="secondary refresh-btn"
              onClick={() => loadHistory(historyPage)}
              disabled={historyLoading}
            >
              <RefreshIcon size={14} />
              <span>Refresh History</span>
            </button>
          </div>

          {/* Daily Typing Time & Date-Wise Visualization Container */}
          <div className="daily-typing-time-container">
            <div className="daily-time-header">
              <div className="daily-time-title">
                <TimerIcon size={18} />
                <span>Daily Typing Breakdown &amp; Time Log</span>
              </div>
              <div className="daily-date-picker-wrap">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', margin: 0 }}>
                  <span style={{ fontWeight: 600 }}>Filter Date:</span>
                  <input
                    type="date"
                    value={selectedHistoryDate}
                    onChange={(e) => setSelectedHistoryDate(e.target.value)}
                    className="daily-date-input"
                  />
                </label>
                {selectedHistoryDate !== today() && (
                  <button
                    type="button"
                    className="secondary"
                    style={{ padding: '4px 10px', fontSize: '12px' }}
                    onClick={() => setSelectedHistoryDate(today())}
                  >
                    Today
                  </button>
                )}
              </div>
            </div>

            {/* Quick Date Selector Pills */}
            {/* <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '12px 0 16px' }}>
              <span style={{ fontSize: '12px', color: '#64748b', alignSelf: 'center', fontWeight: 500 }}>
                Recent Active Dates:
              </span>
              {distinctHistoryDates.map((dateStr) => {
                const isSelected = selectedHistoryDate === dateStr
                const isCurrentToday = dateStr === today()
                return (
                  <button
                    key={dateStr}
                    type="button"
                    className={`tab-pill ${isSelected ? 'active' : ''}`}
                    style={{
                      padding: '4px 10px',
                      fontSize: '12px',
                      borderRadius: '6px',
                      border: isSelected ? '1px solid #2563eb' : '1px solid #cbd5e1',
                      background: isSelected ? '#eff6ff' : '#ffffff',
                      color: isSelected ? '#1d4ed8' : '#334155',
                      fontWeight: isSelected ? 600 : 400,
                    }}
                    onClick={() => {
                      setSelectedHistoryDate(dateStr)
                      setHistoryViewMode('date')
                    }}
                  >
                    {isCurrentToday ? `Today (${dateStr})` : dateStr}
                  </button>
                )
              })}
            </div> */}

            {/* 4-Stat Daily Visual Cards for Selected Date */}
            <div className="daily-time-grid">
              <div className="daily-stat-box primary-stat">
                <span className="daily-stat-label">Total Typing Time</span>
                <strong className="daily-stat-value">
                  {formatDurationSeconds(totalDaySeconds)}
                </strong>
                <small>Active practice on {selectedHistoryDate}</small>
              </div>

              <div className="daily-stat-box">
                <span className="daily-stat-label">Tests on This Date</span>
                <strong className="daily-stat-value" style={{ color: '#0f172a' }}>
                  {dayAttempts.length}
                </strong>
                <small>
                  <span className="text-green" style={{ fontWeight: 600 }}>{dayPassedCount} passed</span> •{' '}
                  <span className="text-red">{dayAttempts.length - dayPassedCount} retry</span>
                </small>
              </div>

              <div className="daily-stat-box">
                <span className="daily-stat-label">Peak Speed Recorded</span>
                <strong className="daily-stat-value text-green">
                  {highestDayWpm > 0 ? `${highestDayWpm} WPM` : '—'}
                </strong>
                <small>Highest score of the day</small>
              </div>

              <div className="daily-stat-box">
                <span className="daily-stat-label">Average Accuracy</span>
                <strong
                  className="daily-stat-value"
                  style={{
                    color: dayAvgAccuracy >= 97 ? '#059669' : dayAvgAccuracy >= 90 ? '#d97706' : '#64748b',
                  }}
                >
                  {dayAvgAccuracy > 0 ? `${dayAvgAccuracy}%` : '—'}
                </strong>
                <small>Precision score for this date</small>
              </div>
            </div>
          </div>

          {/* Toggle between Date-Wise View and All Historical View */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '20px 0 12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>
                {historyViewMode === 'date'
                  ? `Attempts on ${selectedHistoryDate} (${dayAttempts.length})`
                  : `All Historical Attempts (${history.length})`}
              </span>
            </div>

            <div style={{ display: 'flex', gap: '6px' }}>
              <button
                type="button"
                className={`secondary ${historyViewMode === 'date' ? 'active' : ''}`}
                style={{
                  fontSize: '12px',
                  padding: '6px 12px',
                  backgroundColor: historyViewMode === 'date' ? '#eff6ff' : '#ffffff',
                  borderColor: historyViewMode === 'date' ? '#3b82f6' : '#cbd5e1',
                  color: historyViewMode === 'date' ? '#1d4ed8' : '#475569',
                  fontWeight: historyViewMode === 'date' ? 600 : 400,
                }}
                onClick={() => setHistoryViewMode('date')}
              >
                Date-Wise View ({selectedHistoryDate})
              </button>
              <button
                type="button"
                className={`secondary ${historyViewMode === 'all' ? 'active' : ''}`}
                style={{
                  fontSize: '12px',
                  padding: '6px 12px',
                  backgroundColor: historyViewMode === 'all' ? '#eff6ff' : '#ffffff',
                  borderColor: historyViewMode === 'all' ? '#3b82f6' : '#cbd5e1',
                  color: historyViewMode === 'all' ? '#1d4ed8' : '#475569',
                  fontWeight: historyViewMode === 'all' ? 600 : 400,
                }}
                onClick={() => setHistoryViewMode('all')}
              >
                All History View
              </button>
            </div>
          </div>

          {historyLoading ? (
            <div className="loading-state">
              <div className="spinner" />
              <p>Loading attempt history...</p>
            </div>
          ) : (historyViewMode === 'date' ? dayAttempts.length === 0 : history.length === 0) ? (
            <div className="empty-state-card" style={{ padding: '36px 20px', textAlign: 'center' }}>
              <TimerIcon size={36} />
              <h4>
                {historyViewMode === 'date'
                  ? `No typing tests recorded on ${selectedHistoryDate}`
                  : 'No attempts logged yet'}
              </h4>
             
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '12px' }}>
                {historyViewMode === 'date' && selectedHistoryDate !== today() && (
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setSelectedHistoryDate(today())}
                  >
                    Switch to Today
                  </button>
                )}
                <button type="button" className="primary" onClick={() => setActiveTab('test')}>
                  Take Speed Test
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date &amp; Time</th>
                      <th>Mode</th>
                      <th>Passage</th>
                      <th>Net Speed (WPM)</th>
                      <th>Accuracy</th>
                      <th>Errors</th>
                      <th>Time Taken</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(historyViewMode === 'date' ? dayAttempts : history).map((att) => {
                      const isPassing = att.passed
                      const dateStr = formatDateTime(att.completedAtUtc || att.createdAtUtc || att.date)
                      const modeStr = mapTypingMode(att.mode)

                      return (
                        <tr key={att.id}>
                          <td>
                            <strong>{dateStr}</strong>
                          </td>
                          <td>
                            <span className={`mode-pill ${modeStr.toLowerCase()}`}>
                              {modeStr}
                            </span>
                          </td>
                          <td>{att.passageTitle || `#${att.passageId || '-'}`}</td>
                          <td>
                            <strong className={att.wpm >= 45 ? 'text-green' : 'text-slate'}>
                              {att.wpm} WPM
                            </strong>
                          </td>
                          <td>
                            <span className={att.accuracy >= 97 ? 'text-green' : 'text-amber'}>
                              {att.accuracy}%
                            </span>
                          </td>
                          <td className="text-red">{att.errorCount}</td>
                          <td>{formatDurationSeconds(att.timeTakenSeconds)}</td>
                          <td>
                            {isPassing ? (
                              <span className="status-badge passed">PASSED ✓</span>
                            ) : (
                              <span className="status-badge pending">TRY AGAIN</span>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              {historyTotal > 15 && (
                <div className="pagination">
                  <button
                    type="button"
                    disabled={historyPage <= 1}
                    onClick={() => loadHistory(historyPage - 1)}
                  >
                    Previous
                  </button>
                  <span>
                    Page {historyPage} of {Math.ceil(historyTotal / 15)}
                  </span>
                  <button
                    type="button"
                    disabled={historyPage >= Math.ceil(historyTotal / 15)}
                    onClick={() => loadHistory(historyPage + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: RULES & CERTIFICATION CRITERIA */}
      {activeTab === 'rules' && (
        <div className="typing-rules-section">
          <div className="rules-hero-card">
            <TrophyIcon size={36} />
            <div>
              <h3>Zenovix Typing Speed Test Guidelines</h3>
              <p>Standardized speed certification benchmarks for all employees.</p>
            </div>
          </div>

          <div className="rules-cards-grid">
            <div className="rule-card">
              <div className="rule-number">1</div>
              <h4>Passing Standard</h4>
              <p>
                To achieve a passing score on any passage, you must achieve <strong>at least 45 Net WPM</strong> and{' '}
                <strong>97% Accuracy</strong>. Both criteria must be met simultaneously.
              </p>
            </div>

            <div className="rule-card">
              <div className="rule-number">2</div>
              <h4>Distinct Passages Requirement</h4>
              <p>
                Each difficulty level contains 15 unique phrases. You must pass <strong>3 distinct passages</strong> to
                unlock the next difficulty mode. Retaking the same passage will improve your score, but will not count toward
                the 3 distinct passage criteria.
              </p>
            </div>

            <div className="rule-card">
              <div className="rule-number">3</div>
              <h4>Progressive Mode Ladder</h4>
              <p>
                Progression is linear: <strong>Easy &rarr; Medium &rarr; Hard &rarr; Final</strong>. You cannot skip
                levels without qualifying through the server verification.
              </p>
            </div>

            {/* <div className="rule-card">
              <div className="rule-number">4</div>
              <h4>Server-Side Anti-Cheat Sessions</h4>
              <p>
                Tests are generated with a unique, cryptographically secure <code>SessionId</code> with an expiration
                window. Scores are strictly computed and verified on the server using actual timestamps and character
                matrices.
              </p>
            </div> */}

            <div className="rule-card">
              <div className="rule-number">4</div>
              <h4>Final Ultimate Challenge</h4>
              <p>
                Once Hard mode is completed, the Final Ultimate Challenge unlocks.
              </p>
            </div>

            {/* <div className="rule-card">
              <div className="rule-number">5</div>
              <h4>Scoring Formula</h4>
              <p>
                <code>Net WPM = (Correct Characters / 5.0) / Elapsed Minutes</code>
                <br />
                <code>Accuracy % = (Correct Characters / Total Characters Typed) * 100</code>
              </p>
            </div> */}
          </div>
        </div>
      )}
    </div>
  )
}
