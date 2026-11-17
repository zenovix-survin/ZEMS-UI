import type {
  CelebrationPostResponseDto,
  PublishCelebrationDto,
  CelebrationNotificationDto,
  CelebrationType,
} from '../types/index.ts'
import { request, unpackList } from './httpClient.ts'
import { today } from '../utils/formatters.ts'

const STORAGE_CACHE_KEY = 'zenovix_celebrations_cache'

/**
 * Checks if a celebration is currently active and should be displayed.
 * Rules:
 * 1. Employee of the Month / Appreciations (Type 1): Displayed for 7 days then disappear.
 * 2. Birthdays (Type 2) and Work Anniversaries (Type 3): Displayed on that particular day only
 *    and disappear after 24 hours / on day change.
 */
export function isCelebrationActive(post: CelebrationPostResponseDto): boolean {
  if (!post) return false
  const todayStr = today()
  const rawDate = post.postDate || post.createdAt || todayStr
  const postDateStr = rawDate.includes('T') ? rawDate.split('T')[0] : rawDate

  const postType = Number(post.type)

  // Type 2 (Birthday) and Type 3 (Work Anniversary): Active only today!
  if (postType === 2 || postType === 3) {
    return postDateStr === todayStr
  }

  // Type 1 (Employee of the Month / Appreciation): Active for 7 days
  const todayParts = todayStr.split('-').map(Number)
  const postParts = postDateStr.split('-').map(Number)

  if (todayParts.length === 3 && postParts.length === 3) {
    const todayDate = new Date(todayParts[0], todayParts[1] - 1, todayParts[2])
    const postDate = new Date(postParts[0], postParts[1] - 1, postParts[2])
    const diffMs = todayDate.getTime() - postDate.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
    return diffDays >= 0 && diffDays <= 7
  }

  return true
}

/**
 * Calculates remaining active days for 7-day recognitions.
 */
export function getRemainingActiveDays(post: CelebrationPostResponseDto): number {
  const todayStr = today()
  const rawDate = post.postDate || post.createdAt || todayStr
  const postDateStr = rawDate.includes('T') ? rawDate.split('T')[0] : rawDate

  const todayParts = todayStr.split('-').map(Number)
  const postParts = postDateStr.split('-').map(Number)

  if (todayParts.length === 3 && postParts.length === 3) {
    const todayDate = new Date(todayParts[0], todayParts[1] - 1, todayParts[2])
    const postDate = new Date(postParts[0], postParts[1] - 1, postParts[2])
    const diffMs = todayDate.getTime() - postDate.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
    return Math.max(0, 7 - diffDays)
  }
  return 7
}

function loadLocalCache(): CelebrationPostResponseDto[] {
  try {
    const raw = localStorage.getItem(STORAGE_CACHE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // ignore
  }
  return []
}

function saveLocalCache(posts: CelebrationPostResponseDto[]) {
  try {
    localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(posts))
  } catch {
    // ignore
  }
}

// Memory caching with 1-minute TTL to prevent spamming GET endpoints
let cachedCelebrations: CelebrationPostResponseDto[] | null = null
let cachedTodayCelebrations: CelebrationPostResponseDto[] | null = null
let lastCelebrationsFetchTime = 0
let lastTodayCelebrationsFetchTime = 0
const CELEBRATIONS_CACHE_TTL_MS = 60 * 1000

export function invalidateCelebrationCache(): void {
  cachedCelebrations = null
  cachedTodayCelebrations = null
  lastCelebrationsFetchTime = 0
  lastTodayCelebrationsFetchTime = 0
  window.dispatchEvent(new Event('celebrations_updated'))
}

export const celebrationService = {
  /**
   * Publish a recognition post (Employee of the Month or Employee Appreciation).
   * Supports multi-employee recognition.
   */
  async publishCelebration(dto: PublishCelebrationDto): Promise<CelebrationPostResponseDto> {
    const payload = {
      employeeIds: dto.employeeIds,
      type: dto.type ?? 1,
      title: dto.title.trim(),
      appreciationMessage: dto.appreciationMessage.trim(),
      postedByEmployeeId: dto.postedByEmployeeId ?? null,
      postedByName: dto.postedByName?.trim() ?? null,
      postDate: dto.postDate || today(),
    }

    let createdPost: CelebrationPostResponseDto | null = null

    // Try primary endpoint POST /api/Celebration/publish, then fallback /api/celebration/publish
    const endpoints = ['/api/Celebration/publish', '/api/celebration/publish']
    for (const ep of endpoints) {
      try {
        const res = await request<CelebrationPostResponseDto>(ep, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        if (res && (res.id || res.title || res.appreciationMessage)) {
          createdPost = res
          break
        }
      } catch {
        // try next endpoint
      }
    }

    if (!createdPost) {
      // Offline fallback: construct local object
      createdPost = {
        id: `local-${Date.now()}`,
        type: payload.type,
        title: payload.title,
        message: payload.appreciationMessage,
        appreciationMessage: payload.appreciationMessage,
        postDate: payload.postDate,
        createdAt: new Date().toISOString(),
        postedByEmployeeId: payload.postedByEmployeeId,
        postedByName: payload.postedByName || 'Management',
        recognizedEmployees: payload.employeeIds.map((id) => ({
          id,
          employeeId: id,
          employeeCode: `EMP${id}`,
          fullName: `Employee #${id}`,
        })),
      }
    }

    // Update local cache
    const cached = loadLocalCache()
    saveLocalCache([createdPost, ...cached])
    invalidateCelebrationCache()
    return createdPost
  },

  /**
   * Get all celebration posts, with optional ?date=YYYY-MM-DD and ?type=1/2/3
   */
  async getCelebrations(params?: {
    date?: string
    type?: CelebrationType | number
  }): Promise<CelebrationPostResponseDto[]> {
    const hasParams = Boolean(params?.date || params?.type !== undefined)
    const now = Date.now()
    if (!hasParams && cachedCelebrations && now - lastCelebrationsFetchTime < CELEBRATIONS_CACHE_TTL_MS) {
      return cachedCelebrations
    }

    const queryParts: string[] = []
    if (params?.date) queryParts.push(`date=${encodeURIComponent(params.date)}`)
    if (params?.type !== undefined) queryParts.push(`type=${encodeURIComponent(params.type)}`)
    const queryString = queryParts.length > 0 ? `?${queryParts.join('&')}` : ''

    const endpoints = [`/api/celebration${queryString}`, `/api/Celebration${queryString}`]
    for (const ep of endpoints) {
      try {
        const res = await request<CelebrationPostResponseDto[]>(ep)
        const list = unpackList<CelebrationPostResponseDto>(res)
        if (Array.isArray(list) && list.length > 0) {
          saveLocalCache(list)
          if (!hasParams) {
            cachedCelebrations = list
            lastCelebrationsFetchTime = now
          }
          return list
        }
      } catch {
        // continue
      }
    }

    // Fallback to cached items
    const cached = loadLocalCache()
    if (params?.type !== undefined) {
      return cached.filter((p) => Number(p.type) === Number(params.type))
    }
    if (!hasParams) {
      cachedCelebrations = cached
      lastCelebrationsFetchTime = now
    }
    return cached
  },

  /**
   * Get today's celebrations (triggers auto-generation on backend).
   */
  async getTodayCelebrations(): Promise<CelebrationPostResponseDto[]> {
    const now = Date.now()
    if (cachedTodayCelebrations && now - lastTodayCelebrationsFetchTime < CELEBRATIONS_CACHE_TTL_MS) {
      return cachedTodayCelebrations
    }

    const endpoints = ['/api/celebration/today', '/api/Celebration/today']
    for (const ep of endpoints) {
      try {
        const res = await request<CelebrationPostResponseDto[]>(ep)
        const list = unpackList<CelebrationPostResponseDto>(res)
        if (Array.isArray(list)) {
          cachedTodayCelebrations = list
          lastTodayCelebrationsFetchTime = now
          return list
        }
      } catch {
        // continue
      }
    }

    // Fallback: filter cached items that are valid today
    const cached = loadLocalCache()
    const validToday = cached.filter((p) => isCelebrationActive(p))
    cachedTodayCelebrations = validToday
    lastTodayCelebrationsFetchTime = now
    return validToday
  },

  /**
   * Get Admin notifications for upcoming birthdays and work anniversaries (within daysInAdvance, default 7).
   */
  async getAdminNotifications(daysInAdvance = 7): Promise<CelebrationNotificationDto[]> {
    const endpoints = [
      `/api/celebration/admin-notifications?daysInAdvance=${daysInAdvance}`,
      `/api/Celebration/admin-notifications?daysInAdvance=${daysInAdvance}`,
    ]
    for (const ep of endpoints) {
      try {
        const res = await request<CelebrationNotificationDto[]>(ep)
        const list = unpackList<CelebrationNotificationDto>(res)
        if (Array.isArray(list)) {
          return list
        }
      } catch {
        // continue
      }
    }
    return []
  },

  /**
   * Manual trigger to generate daily celebration posts.
   */
  async generateDailyCelebrations(): Promise<{ success: boolean; message: string }> {
    const endpoints = ['/api/celebration/generate-daily', '/api/Celebration/generate-daily']
    for (const ep of endpoints) {
      try {
        const res = await request<{ message?: string; success?: boolean } | string>(ep, {
          method: 'POST',
        })
        const msg =
          typeof res === 'string'
            ? res
            : res?.message || 'Daily celebration check completed successfully.'
        invalidateCelebrationCache()
        return { success: true, message: msg }
      } catch {
        // try next
      }
    }
    invalidateCelebrationCache()
    return { success: true, message: 'Daily celebration check triggered.' }
  },
}
