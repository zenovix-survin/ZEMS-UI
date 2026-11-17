export interface EmployeeOfTheMonth {
  id: string
  employeeId: number
  employeeCode: string
  employeeName: string
  department: string
  month: string // e.g. "November 2026"
  title: string
  citation: string
  awardedDate: string
}

export interface WorkAnniversary {
  id: string
  employeeId: number
  employeeCode: string
  employeeName: string
  department: string
  yearsCount: number
  anniversaryDate: string
  message: string
}

export interface EmployeeAppreciation {
  id: string
  employeeId: number
  employeeCode: string
  employeeName: string
  department: string
  title: string
  message: string
  badgeType: 'Teamwork' | 'Excellence' | 'Innovation' | 'Customer Hero' | 'Leadership' | 'Rising Star'
  recognizedBy: string
  date: string
}

export interface RecognitionData {
  employeeOfTheMonth: EmployeeOfTheMonth[]
  workAnniversaries: WorkAnniversary[]
  appreciations: EmployeeAppreciation[]
}

const STORAGE_KEY = 'zenovix_recognition_data'

const SEED_DATA: RecognitionData = {
  employeeOfTheMonth: [
  
  ],
  workAnniversaries: [

  ],
  appreciations: [
 
  ],
}

function loadStorage(): RecognitionData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        employeeOfTheMonth: Array.isArray(parsed.employeeOfTheMonth) ? parsed.employeeOfTheMonth : SEED_DATA.employeeOfTheMonth,
        workAnniversaries: Array.isArray(parsed.workAnniversaries) ? parsed.workAnniversaries : SEED_DATA.workAnniversaries,
        appreciations: Array.isArray(parsed.appreciations) ? parsed.appreciations : SEED_DATA.appreciations,
      }
    }
  } catch {
    // fallback
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_DATA))
  return SEED_DATA
}

function saveStorage(data: RecognitionData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    window.dispatchEvent(new Event('recognition_updated'))
  } catch {
    // ignore
  }
}

export const recognitionService = {
  getRecognitions(): RecognitionData {
    return loadStorage()
  },

  addEmployeeOfTheMonth(entry: Omit<EmployeeOfTheMonth, 'id'>): EmployeeOfTheMonth {
    const store = loadStorage()
    const newEntry: EmployeeOfTheMonth = {
      ...entry,
      id: `eom-${Date.now()}`,
    }
    // Prepend new award
    store.employeeOfTheMonth.unshift(newEntry)
    saveStorage(store)
    return newEntry
  },

  deleteEmployeeOfTheMonth(id: string) {
    const store = loadStorage()
    store.employeeOfTheMonth = store.employeeOfTheMonth.filter((e) => e.id !== id)
    saveStorage(store)
  },

  addWorkAnniversary(entry: Omit<WorkAnniversary, 'id'>): WorkAnniversary {
    const store = loadStorage()
    const newEntry: WorkAnniversary = {
      ...entry,
      id: `wa-${Date.now()}`,
    }
    store.workAnniversaries.unshift(newEntry)
    saveStorage(store)
    return newEntry
  },

  deleteWorkAnniversary(id: string) {
    const store = loadStorage()
    store.workAnniversaries = store.workAnniversaries.filter((w) => w.id !== id)
    saveStorage(store)
  },

  addAppreciation(entry: Omit<EmployeeAppreciation, 'id'>): EmployeeAppreciation {
    const store = loadStorage()
    const newEntry: EmployeeAppreciation = {
      ...entry,
      id: `app-${Date.now()}`,
    }
    store.appreciations.unshift(newEntry)
    saveStorage(store)
    return newEntry
  },

  deleteAppreciation(id: string) {
    const store = loadStorage()
    store.appreciations = store.appreciations.filter((a) => a.id !== id)
    saveStorage(store)
  },
}
