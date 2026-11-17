// Re-export common HTTP and Token utilities
export * from './httpClient.ts'

// Re-export formatters and general utilities
export * from '../utils/formatters.ts'

// Re-export employee normalizers and helpers
export * from '../utils/employeeHelpers.ts'

// Re-export storage managers
export * from './storage/employeeStore.ts'
export * from './storage/leavesStore.ts'
export * from './storage/holidaysStore.ts'
export * from './storage/documentsStore.ts'

// Import modular services
import { authService } from './authService.ts'
import { employeeService } from './employeeService.ts'
import { attendanceService } from './attendanceService.ts'
import { punchService } from './punchService.ts'
import { shiftService } from './shiftService.ts'
import { leaveService, normalizeLeaveResponse } from './leaveService.ts'
import { holidayService, normalizeHolidayResponse } from './holidayService.ts'
import { documentService } from './documentService.ts'
import { correctionService } from './correctionService.ts'
import { typingService } from './typingService.ts'
import { celebrationService } from './celebrationService.ts'
import { feedbackService } from './feedbackService.ts'

export {
  authService,
  employeeService,
  attendanceService,
  punchService,
  shiftService,
  leaveService,
  holidayService,
  documentService,
  correctionService,
  typingService,
  celebrationService,
  feedbackService,
  normalizeLeaveResponse,
  normalizeHolidayResponse,
}

// Unified api object preserving 100% backward compatibility
export const api = {
  ...authService,
  ...employeeService,
  ...attendanceService,
  ...punchService,
  ...shiftService,
  ...leaveService,
  ...holidayService,
  ...documentService,
  ...correctionService,
  ...typingService,
  ...celebrationService,
  ...feedbackService,
}

