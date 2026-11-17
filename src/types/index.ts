export type UserRole = 'admin' | 'employee'

export interface User {
  id: number
  employeeCode: string
  fullName: string
  email: string
  role: UserRole
  department?: string
  designation?: string
  avatarUrl?: string
}

export interface Employee {
  id: number
  employeeCode: string
  fullName: string
  email: string | null
  isActive: boolean
  department?: string | null
  designation?: string | null
  phone?: string | null
  phoneNumber?: string | null
  joinDate?: string
  shiftId?: number
  shiftName?: string
  shiftTime?: string
  gender?: string
  dob?: string
  dateOfBirth?: string
  bloodGroup?: string
  address?: string
  reportingManager?: string
  emergencyContactName?: string
  emergencyContactNumber?: string
  emergencyContact?: {
    name: string
    relation?: string
    phone: string
  }
}

export interface UpdateEmployeeDto {
  id?: number
  fullName: string
  email?: string | null
  isActive?: boolean
  department?: string | null
  designation?: string | null
  phoneNumber?: string | null
  shiftId?: number
  address?: string | null
  bloodGroup?: string | null
  emergencyContactName?: string | null
  emergencyContactNumber?: string | null
  dateOfBirth?: string | null
  joinDate?: string | null
}

export interface Attendance {
  id: number
  employeeId: number
  employeeCode: string
  employeeName: string | null
  department: string | null
  date: string
  firstIn: string | null
  lastOut: string | null
  workedMinutes: number
  status: number | string
  breakMinutes: number
  isLate: boolean
  lateMinutes: number
  isEarlyExit: boolean
  remarks: string | null
}

export interface Punch {
  id: number
  employeeId: number
  punchTimeUtc: string
  punchType: string // 'IN' | 'OUT'
  deviceId?: string
}

export interface AttendanceResult {
  items: Attendance[]
  totalCount: number
  page: number
  pageSize: number
  totalPages: number
}

export interface Shift {
  id: number
  name: string
  shiftName?: string
  startTime: string
  endTime: string
  shiftTime?: string
  graceMinutes?: number
}

export interface CreateEmployee {
  employeeCode: string
  fullName: string
  email: string | null
  shiftId: number
  department: string | null
  departmentName?: string | null
  designation: string | null
  joinDate: string
  isActive?: boolean
  username?: string
  password?: string
  role?: string
}

export type LeaveType = 'Casual Leave' | 'Sick Leave' | 'Unpaid Leave'

export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected' | 'Cancelled'

export interface LeaveRequest {
  id: number
  employeeId: number
  employeeCode: string
  employeeName: string
  department?: string | null
  leaveType: LeaveType | string
  fromDate: string
  toDate: string
  startDate?: string
  endDate?: string
  daysCount: number
  isHalfDay: boolean
  reason: string
  appliedOn: string
  status: LeaveStatus | string
  approverRemarks?: string | null
  rejectionReason?: string | null
  reviewerEmployeeId?: number | null
  reviewerName?: string | null
  reviewedOn?: string | null
  notifyEmployeeId?: number | null
  notifyEmployeeName?: string | null
}

export interface LeaveBalance {
  leaveType: LeaveType | string
  totalAllowed: number
  used: number
  available: number
  year?: number
}

export interface Holiday {
  id: number
  title: string
  date: string
  day: string
  type: 'Public' | 'Company'
  description?: string
  year?: number
}

// Backend API Contract DTOs
export interface ApplyLeaveDto {
  leaveType: LeaveType | string
  fromDate: string
  toDate: string
  startDate?: string
  endDate?: string
  daysCount?: number
  isHalfDay?: boolean
  reason: string
  notifyEmployeeId?: number | null
  notifyEmployeeName?: string | null
}

export interface LeaveResponseDto {
  id: number
  employeeId: number
  employeeCode?: string
  employeeName?: string
  department?: string | null
  leaveType: LeaveType | string
  fromDate: string
  toDate: string
  startDate?: string
  endDate?: string
  daysCount: number
  isHalfDay: boolean
  reason: string
  appliedOn: string
  status: LeaveStatus | string
  approverRemarks?: string | null
  remark?: string | null;
  rejectionReason?: string | null
  reviewerEmployeeId?: number | null
  reviewerName?: string | null
  reviewedOn?: string | null
  notifyEmployeeId?: number | null
  notifyEmployeeName?: string | null
}

export interface LeaveBalanceResDto {
  leaveType: string
  totalAllowed: number
  used: number
  available: number
  year?: number
}

export interface HolidayResponseDto {
  id: number
  title: string
  date: string
  day?: string
  type?: 'Public' | 'Company' | string
  description?: string
  year?: number
}

export interface CreateHolidayDto {
  title: string
  date: string
  day?: string
  type?: 'Public' | 'Company'
  description?: string
}

export type DocumentStatus = 'Pending' | 'Uploaded' | 'Submitted' | 'Approved' | 'Rejected'

export interface DocumentRequirement {
  id: number
  requirementId?: number
  documentTypeId?: number | null   // from server: documentTypeId field
  employeeId: number
  employeeCode?: string
  employeeName?: string
  department?: string | null
  documentName: string
  documentType?: string
  description?: string
  maxSizeInMb?: number
  status: DocumentStatus | string
  fileName?: string | null
  fileUrl?: string | null
  fileSize?: number | null
  fileType?: string | null
  uploadedOn?: string | null
  assignedOn?: string | null
  createdAt?: string | null
  updatedAt?: string | null
  remarks?: string | null
}

export interface DocumentTypeDto {
  id?: number
  name: string
  description?: string | null
}

export interface AssignDocumentDto {
  employeeIds?: number[]
  documentNames: string[]
  documentTypeIds?: number[]
  description?: string
  notes?: string
  maxSizeInMb?: number
  dueDate?: string
  employeeId?: number[] | number
  documentTypeId?: number[] | number
}

// Attendance / Punch Correction
export type CorrectionStatus = 'Pending' | 'Approved' | 'Rejected'

export interface AttendanceCorrectionRequest {
  id: number
  employeeId: number
  employeeCode?: string
  employeeName?: string
  date: string // "YYYY-MM-DD"
  dailyAttendanceId?: number | null
  reason: string
  adminRemark?: string | null
  status: CorrectionStatus | string
  raisedAtUtc: string
  attendanceStatus?: string
}

export interface RaiseCorrectionRequestDto {
  reason: string
}

export interface ReviewCorrectionRequestDto {
  adminRemark?: string
}

// ============================================================
// TYPING TEST & SPEED CERTIFICATION
// ============================================================
export type TypingMode = 'Easy' | 'Medium' | 'Hard' | 'Final'

export interface TypingPassageDto {
  id: number
  title?: string
  content: string
  wordCount: number
  difficultyMode: TypingMode | string
  durationSeconds: number
  hasPassed?: boolean
}

export interface TypingTestDto {
  sessionId: string // Server session Guid
  passageId: number
  title?: string
  content: string
  difficultyMode: TypingMode | string
  durationSeconds: number
}

export interface SubmitTypingAttemptDto {
  sessionId: string
  typedText: string
  clientDurationSeconds?: number
}

export interface TypingResultDto {
  attemptId?: number
  wpm: number
  netWpm?: number
  grossWpm?: number
  accuracy: number
  totalCharactersTyped: number
  correctCharacters: number
  errorCount: number
  timeTakenSeconds: number
  passed: boolean
  distinctPassagesPassedInMode: number
  currentUnlockedMode: TypingMode | string
  nextModeUnlocked?: boolean
  nextMode?: TypingMode | string
  finalCompleted?: boolean
  message?: string
}

export interface TypingProgressResponseDto {
  currentUnlockedMode: TypingMode | string
  easyPassedCount: number
  mediumPassedCount: number
  hardPassedCount: number
  finalCompleted: boolean
  passedPassageIds: number[]
  totalPassagesPerMode?: number
}

export interface TypingAttemptDto {
  id: number
  passageId?: number
  passageTitle?: string
  mode: TypingMode | string | number
  wpm: number
  accuracy: number
  totalCharactersTyped: number
  correctCharacters: number
  errorCount: number
  timeTakenSeconds: number
  passed: boolean
  createdAtUtc?: string
  completedAtUtc?: string
  date?: string
}

export interface AdminTypingEmployeeSummaryDto {
  employeeId: number
  employeeCode: string
  employeeName: string
  department?: string
  currentUnlockedMode: TypingMode | string
  topWpm: number
  bestAccuracy: number
  totalAttempts: number
  finalCompleted: boolean
  finalCompletedAtUtc?: string
  easyDistinctPassed?: number
  mediumDistinctPassed?: number
  hardDistinctPassed?: number
}

export interface AdminTypingOverviewDto {
  leaderboard: AdminTypingEmployeeSummaryDto[]
  totalParticipants: number
  finalPassedCount: number
}

// ==================== CELEBRATIONS & RECOGNITIONS ====================

export const CelebrationType = {
  EmployeeOfTheMonth: 1,
  Birthday: 2,
  WorkAnniversary: 3,
} as const

export type CelebrationType = (typeof CelebrationType)[keyof typeof CelebrationType]

export interface RecognizedEmployeeDto {
  id: number
  employeeId?: number
  employeeCode: string
  fullName?: string
  employeeName?: string
  department?: string
  designation?: string
}

export interface CelebrationPostResponseDto {
  id: number | string
  type: CelebrationType | number
  title?: string
  message?: string
  appreciationMessage?: string
  postedByEmployeeId?: number | null
  postedByName?: string | null
  postDate: string
  createdAt?: string
  recognizedEmployees?: RecognizedEmployeeDto[]
  employees?: RecognizedEmployeeDto[]
}

export interface PublishCelebrationDto {
  employeeIds: number[]
  type: number // 1 for EmployeeOfTheMonth / Appreciation
  title: string
  appreciationMessage: string
  postedByEmployeeId?: number | null
  postedByName?: string | null
  postDate?: string | null
}

export interface CelebrationNotificationDto {
  employeeId: number
  employeeName: string
  employeeCode: string
  department?: string
  designation?: string
  type: CelebrationType | number
  typeDescription?: string
  eventDate: string
  daysRemaining: number
  milestoneCount?: number
  yearsCount?: number
  message?: string
}

// ==================== EMPLOYEE FEEDBACK ====================

export interface EmployeeFeedbackDto {
  id: string
  employeeId?: number | null
  employeeName?: string
  employeeCode?: string
  department?: string
  category: 'Suggestion' | 'Appreciation' | 'Workplace & Facilities' | 'Grievance' | 'General'
  subject: string
  message: string
  rating?: number
  isAnonymous: boolean
  submittedAt: string
  status: 'New' | 'Reviewed' | 'Resolved'
  adminNotes?: string
}




