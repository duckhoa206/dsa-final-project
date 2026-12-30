// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Danh mục World Cup 2026 cho đồ án DSA

import { rememberTicket, storedToken } from '../lib/my-tickets'
import { addNotice } from '../lib/notices'

type Section = {
  section_id: string
  capacity: number
  available: number
}

export type Inventory = { current_minute: number; sections: Section[] }

export type Hold = {
  hold_id: number
  section_id: string
  customer_id: string
  created_at: number
  expires_at: number | null
  remaining_ms?: number
  status: string
  requires_token?: boolean
  access_token?: string
}

export type Release = {
  hold: Hold
  freed_section_id: string | null
  promoted: Hold | null
}

export type Overview = {
  current_minute: number
  totals: {
    capacity: number; available: number; held: number; confirmed: number
    waiting: number; cancelled: number; expired: number
  }
  sections: (Section & { held: number; confirmed: number; waiting: number })[]
  next_expiring: { hold_id: number; section_id: string; expires_at: number; remaining_ms?: number } | null
  recent: { hold_id: number; section_id: string; status: string; created_at: number }[]
}

export type TicketOperations = {
  joinWaitlist: (sectionId: string, customerId: string) => Promise<Hold>
  confirmHold: (holdId: number, token?: string) => Promise<Hold>
  cancelHold: (holdId: number, token?: string) => Promise<Release>
  nextExpiring: (signal?: AbortSignal) => Promise<Hold | null>
  advanceClock: (toMinute: number) => Promise<Release[]>
}

export type TicketsClient = {
  lookupHold: (holdId: string) => Promise<Hold>
  listSections: () => Promise<Inventory>
  createHold: (sectionId: string, customerId: string) => Promise<Hold>
  overview: (signal?: AbortSignal) => Promise<Overview>
  operations?: TicketOperations
}

type Outcome<T> = { ok: boolean; code: string; value: T }
const messages: Readonly<Record<string, string>> = {
  HOLD_NOT_FOUND: 'Không tìm thấy mã giữ vé.',
  INVALID_INPUT: 'Dữ liệu gửi lên không hợp lệ.',
  UNKNOWN_SECTION: 'Khu này không còn trong sơ đồ. Hãy tải lại sơ đồ.',
  CUSTOMER_ACTIVE: 'Mã khách này đã có lượt đặt vé.',
  SECTION_FULL: 'Khu này đã hết vé. Hãy chọn khu khác.',
  SECTION_HAS_SPACE: 'Vị trí này vừa có vé. Bạn có thể đặt vé ngay.',
  INVALID_STATUS: 'Trạng thái hiện tại của vé không cho phép thao tác này.',
  HOLD_EXPIRED: 'Lượt giữ chỗ đã hết hạn.',
  CLOCK_BACKWARD: 'Phút cần đến phải bằng hoặc lớn hơn giờ hiện tại.',
  SNAPSHOT_WRITE_FAILED: 'Không lưu được thay đổi. Bạn có thể thử lại.',
  RATE_LIMIT: 'Bạn thao tác hơi nhanh. Vui lòng thử lại sau.',
  HOLD_FORBIDDEN: 'Mã bí mật không đúng nên không đổi được lượt này.',
  CATALOG_UNAVAILABLE: 'Chưa đọc được dữ liệu giá vé. Hãy thử lại.',
  SUPPORT_UNAVAILABLE: 'Chưa tạo được phiếu hỗ trợ. Hãy thử lại.',
  BACKEND_UNAVAILABLE: 'Không kết nối được máy chủ đặt vé. Hãy thử lại.',
}

const invalidResponse = 'Máy chủ trả về dữ liệu không hợp lệ. Hãy thử lại.'
const genericError = 'Hệ thống đặt vé đang gặp lỗi. Hãy thử lại.'

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : genericError
}

export const isMissingHold = (error: unknown) =>
  error instanceof TicketRequestError && error.code === 'HOLD_NOT_FOUND'

class TicketRequestError extends Error {
  constructor(readonly code: string, message: string) {
    super(message)
  }
}

function readOutcome<T>(body: Outcome<T>): T {
  if (!body.ok) {
    throw new TicketRequestError(body.code, Object.hasOwn(messages, body.code) ? messages[body.code] : genericError)
  }
  return body.value
}

async function request<T>(path: string, options?: RequestInit, allowNull = false): Promise<T> {
  let response: Response
  let body: unknown
  try {
    response = await fetch(`/api${path}`, options)
    body = await response.json()
  } catch (error) {
    if (options?.signal?.aborted) throw error
    throw new Error('Không kết nối được máy chủ đặt vé. Hãy thử lại.')
  }
  if (typeof body !== 'object' || body === null || !('ok' in body) ||
      typeof body.ok !== 'boolean' || body.ok !== response.ok ||
      !('code' in body) || typeof body.code !== 'string' || !('value' in body) ||
      (body.ok && (typeof body.value !== 'object' || (body.value === null && !allowNull)))) {
    throw new Error(invalidResponse)
  }
  return readOutcome({ ok: body.ok, code: body.code, value: body.value as T })
}

const sessionId = (() => {
  const generated = globalThis.crypto.randomUUID()
  try {
    const existing = sessionStorage.getItem('ticket-browser-session')
    if (existing) return existing
    sessionStorage.setItem('ticket-browser-session', generated)
  } catch { /* Keep a session in memory when storage is unavailable. */ }
  return generated
})()

function postJson<T>(path: string, payload: object, signal?: AbortSignal): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', 'X-Ticket-Session': sessionId },
    body: JSON.stringify(payload),
  })
}

export type SupportTopic = 'payment' | 'seat_conflict' | 'refund' | 'group'

export function createSupportTicket(topic: SupportTopic, transactionId?: string) {
  return postJson<{ code: string }>('/support/tickets', { topic, transaction_id: transactionId })
}

export type AdvisorResult = {
  mode: 'local' | 'gemini' | 'openrouter'
  answer: string
  sections: (Section & { stadium_section?: string; row?: string; price_cents?: number | null; tier?: string })[]
  fallback: 'NOT_CONFIGURED' | 'RATE_LIMIT' | 'TIMEOUT' | 'PROVIDER_ERROR' | null
  gemini_note: string | null
  steps?: string[]
  support_topic?: SupportTopic
  reference?: { title: string; url?: string; action?: 'map' | 'schedule' | null }
}

export async function askAdvisor(question: string, signal?: AbortSignal): Promise<AdvisorResult> {
  try {
    return await postJson<AdvisorResult>('/advisor', { question }, signal)
  } catch (error) {
    // Older, still-running demos require an explicit mode.
    if (!(error instanceof TicketRequestError) || error.code !== 'INVALID_INPUT') throw error
    return postJson<AdvisorResult>('/advisor', { question, mode: 'local' }, signal)
  }
}

// Giữ mã bí mật của lượt vừa tạo để trình duyệt này xác nhận hoặc hủy được.
async function createTicket(path: string, sectionId: string, customerId: string): Promise<Hold> {
  const hold = await postJson<Hold>(path, { section_id: sectionId, customer_id: customerId })
  if (hold.access_token) {
    rememberTicket({ holdId: hold.hold_id, token: hold.access_token, customerId: hold.customer_id, status: hold.status })
    addNotice(hold)
  }
  return hold
}

function changeHold<T>(holdId: number, action: 'confirm' | 'cancel', token = storedToken(holdId)): Promise<T> {
  return request<T>(`/holds/${holdId}/${action}`, {
    method: 'POST',
    headers: token ? { 'X-Hold-Token': token } : undefined,
  })
}

export const liveTickets: TicketsClient = {
  lookupHold: (holdId) => request<Hold>(`/holds/${encodeURIComponent(holdId)}`),
  listSections: () => request<Inventory>('/sections'),
  createHold: (sectionId, customerId) => createTicket('/holds', sectionId, customerId),
  overview: (signal) => request<Overview>('/overview', { signal }),
  operations: {
    joinWaitlist: (sectionId, customerId) => createTicket('/waitlist', sectionId, customerId),
    confirmHold: (holdId, token) => changeHold<Hold>(holdId, 'confirm', token),
    cancelHold: (holdId, token) => changeHold<Release>(holdId, 'cancel', token),
    nextExpiring: (signal) => request<Hold | null>('/next-expiring', { signal }, true),
    advanceClock: (toMinute) => postJson<Release[]>('/clock/advance', { to_minute: toMinute }),
  },
}

type HoldFixture = {
  sections: Outcome<Inventory>
  first_hold: Outcome<Hold>
  errors: Record<'INVALID_INPUT' | 'UNKNOWN_SECTION' | 'CUSTOMER_ACTIVE' | 'SECTION_FULL', Outcome<null>>
}

function rejectMock(outcome: Outcome<null>): never {
  readOutcome(outcome)
  throw new Error(invalidResponse)
}

export function createMockTickets(fixture: HoldFixture): TicketsClient {
  const model = structuredClone(fixture.sections)
  const customers = new Set<string>()
  const holds = new Map<string, Hold>()
  let nextId = fixture.first_hold.value.hold_id

  return {
    async lookupHold(holdId) {
      const hold = holds.get(holdId.replace(/^0+/, ''))
      if (!hold) throw new Error(messages.HOLD_NOT_FOUND)
      return { ...hold }
    },
    async listSections() {
      return readOutcome(structuredClone(model))
    },
    async createHold(sectionId, customerId) {
      sectionId = sectionId.trim()
      customerId = customerId.trim()
      const section = model.value.sections.find((entry) => entry.section_id === sectionId)

      if (!sectionId || !customerId) rejectMock(fixture.errors.INVALID_INPUT)
      if (!section) rejectMock(fixture.errors.UNKNOWN_SECTION)
      if (customers.has(customerId)) rejectMock(fixture.errors.CUSTOMER_ACTIVE)
      if (!section.available) rejectMock(fixture.errors.SECTION_FULL)

      section.available -= 1
      customers.add(customerId)
      const hold = {
        ...readOutcome(fixture.first_hold),
        hold_id: nextId++,
        section_id: sectionId,
        customer_id: customerId,
      }
      holds.set(String(hold.hold_id), hold)
      rememberTicket({ holdId: hold.hold_id, token: '', customerId, status: hold.status })
      addNotice(hold)
      return { ...hold }
    },
    // Dữ liệu mẫu chỉ tạo được lượt đang giữ.
    async overview() {
      const { current_minute, sections } = readOutcome(structuredClone(model))
      const rows = sections.map(section => ({
        ...section, held: section.capacity - section.available, confirmed: 0, waiting: 0,
      }))
      const total = (key: 'capacity' | 'available' | 'held') => rows.reduce((sum, row) => sum + row[key], 0)
      const created = [...holds.values()]
      const first = created[0]
      return {
        current_minute,
        totals: {
          capacity: total('capacity'), available: total('available'), held: total('held'),
          confirmed: 0, waiting: 0, cancelled: 0, expired: 0,
        },
        sections: rows,
        next_expiring: first ? {
          hold_id: first.hold_id, section_id: first.section_id, expires_at: first.expires_at ?? 0,
        } : null,
        recent: created.reverse().slice(0, 8).map(({ hold_id, section_id, status, created_at }) =>
          ({ hold_id, section_id, status, created_at })),
      }
    },
  }
}
