import type { HolidayResponseDto, CreateHolidayDto } from '../types/index.ts'
import { request } from './httpClient.ts'
import { today } from '../utils/formatters.ts'
import {
  getHolidaysFromStore,
  saveHolidaysToStore,
  addHolidayToStore,
  removeHolidayFromStore,
} from './storage/holidaysStore.ts'

export function normalizeHolidayResponse(raw: unknown): HolidayResponseDto {
  const r = (raw as Record<string, unknown>) || {}
  const dateStr = String(r.date || r.Date || today())
  const dateObj = new Date(dateStr)
  const dayName = String(
    r.day ||
      r.Day ||
      (!Number.isNaN(dateObj.getTime())
        ? dateObj.toLocaleDateString('en-US', { weekday: 'long' })
        : ''),
  )
  return {
    id: Number(r.id || r.Id || r.holidayId || r.HolidayId || Date.now()),
    title: String(r.title || r.Title || r.name || r.Name || 'Holiday'),
    date: dateStr,
    day: dayName,
    type: String(r.type || r.Type || 'Company'),
    description: (r.description as string) || (r.Description as string) || '',
    year: Number(r.year || r.Year || dateObj.getFullYear()),
  }
}

export const holidayService = {
  getHolidays: async (year?: number | null): Promise<HolidayResponseDto[]> => {
    const qs = year ? `?year=${year}` : ''
    const endpoints = [
      `/api/Holiday${qs}`,
      `/api/Holidays${qs}`,
      `/api/Holiday/all${qs}`,
      `/api/Holidays/all${qs}`,
    ]

    for (const ep of endpoints) {
      try {
        const res = await request<HolidayResponseDto[] | { items?: HolidayResponseDto[] }>(ep)
        if (Array.isArray(res) && res.length > 0) {
          const list = res.map(normalizeHolidayResponse)
          saveHolidaysToStore(list)
          return list
        }
        const obj = res as { items?: HolidayResponseDto[] } | null
        if (obj && Array.isArray(obj.items) && obj.items.length > 0) {
          const list = obj.items.map(normalizeHolidayResponse)
          saveHolidaysToStore(list)
          return list
        }
      } catch {
        // try next
      }
    }

    const list = getHolidaysFromStore()
    if (year) {
      return list.filter((h) => {
        const y = new Date(h.date).getFullYear()
        return y === year || h.year === year
      })
    }
    return list
  },

  createHoliday: async (dto: CreateHolidayDto): Promise<HolidayResponseDto> => {
    const endpoints = ['/api/Holiday', '/api/Holidays']
    const dateObj = new Date(dto.date)
    const dayName = dto.day || dateObj.toLocaleDateString('en-US', { weekday: 'long' })
    const payload = {
      ...dto,
      day: dayName,
      Day: dayName,
      title: dto.title.trim(),
      Title: dto.title.trim(),
      type: dto.type || 'Company',
      Type: dto.type || 'Company',
      year: dateObj.getFullYear(),
      Year: dateObj.getFullYear(),
    }

    for (const ep of endpoints) {
      try {
        const res = await request<HolidayResponseDto>(ep, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        if (res && res.title) {
          const normalized = normalizeHolidayResponse(res)
          addHolidayToStore(normalized)
          return normalized
        }
      } catch {
        // try next
      }
    }

    const fallback: HolidayResponseDto = {
      id: Date.now(),
      title: dto.title.trim(),
      date: dto.date,
      day: dayName,
      type: dto.type || 'Company',
      description: dto.description || '',
      year: dateObj.getFullYear(),
    }
    addHolidayToStore(fallback)
    return fallback
  },

  deleteHoliday: async (id: number): Promise<boolean> => {
    const numId = Number(id)
    const endpoints = [
      `/api/Holiday/${numId}`,
      `/api/Holidays/${numId}`,
      `/api/Holiday?id=${numId}`,
    ]

    for (const ep of endpoints) {
      try {
        await request<unknown>(ep, { method: 'DELETE' })
        removeHolidayFromStore(numId)
        return true
      } catch {
        // try next
      }
    }

    removeHolidayFromStore(numId)
    return true
  },
}
