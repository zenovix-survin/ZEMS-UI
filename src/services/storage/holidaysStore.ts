import type { HolidayResponseDto } from '../../types/index.ts'

const HOLIDAYS_STORAGE_KEY = 'zenovix_global_holidays'

const INITIAL_DEMO_HOLIDAYS: HolidayResponseDto[] = [
  { id: 1, title: 'Diwali (Deepavali)', date: '2026-11-08', day: 'Sunday', type: 'Company', description: 'Festival of Lights' },
  { id: 2, title: 'Guru Nanak Jayanti', date: '2026-11-24', day: 'Tuesday', type: 'Company', description: 'Guru Nanak Birthday' },
  { id: 3, title: 'Christmas Day', date: '2026-12-25', day: 'Friday', type: 'Public', description: 'Christmas Celebration' },
  { id: 4, title: 'New Year Day', date: '2027-01-01', day: 'Friday', type: 'Company', description: 'New Year 2027 Celebration' },
  { id: 5, title: 'Republic Day', date: '2027-01-26', day: 'Tuesday', type: 'Public', description: 'National Republic Day' },
  { id: 6, title: 'Holi', date: '2027-03-23', day: 'Tuesday', type: 'Public', description: 'Festival of Colors' },
]

export function getHolidaysFromStore(): HolidayResponseDto[] {
  try {
    const raw = localStorage.getItem(HOLIDAYS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as HolidayResponseDto[]
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
    localStorage.setItem(HOLIDAYS_STORAGE_KEY, JSON.stringify(INITIAL_DEMO_HOLIDAYS))
    return INITIAL_DEMO_HOLIDAYS
  } catch {
    return INITIAL_DEMO_HOLIDAYS
  }
}

export function saveHolidaysToStore(holidays: HolidayResponseDto[]): void {
  try {
    localStorage.setItem(HOLIDAYS_STORAGE_KEY, JSON.stringify(holidays))
  } catch {
    // ignore
  }
}

export function addHolidayToStore(h: HolidayResponseDto): void {
  try {
    const current = getHolidaysFromStore()
    const updated = [...current, h]
    localStorage.setItem(HOLIDAYS_STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // ignore
  }
}

export function removeHolidayFromStore(id: number): void {
  try {
    const current = getHolidaysFromStore()
    const updated = current.filter((h) => Number(h.id) !== Number(id))
    localStorage.setItem(HOLIDAYS_STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // ignore
  }
}
