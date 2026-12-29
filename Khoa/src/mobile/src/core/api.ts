// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Địa chỉ Metro, phiên thiết bị và giao tiếp với FastAPI

import { uuid } from 'expo'
import Constants from 'expo-constants'
import { read, write } from './storage'
import type { CoreError, Hold } from './types'
import { statusLabels } from './types'

export function apiRoot(configured?: string, origin?: string, hostUri?: string) {
  if (configured?.trim()) return configured.trim().replace(/\/+$/, '').replace(/\/api$/, '')
  if (origin) return origin
  const host = hostUri?.trim().replace(/^\w+:\/\//, '').split('/')[0]
  return host ? (/:\d+$/.test(host) ? 'http://' : 'https://') + host : ''
}

// Thiếu địa chỉ thì báo cấu hình, tránh gửi mã vé đến localhost của điện thoại.
export const serverUrl = apiRoot(process.env.EXPO_PUBLIC_API_URL,
  process.env.EXPO_OS === 'web' ? globalThis.location?.origin : undefined,
  Constants.expoConfig?.hostUri)

const messages: Record<string, string> = {
  CONFIG: 'Chưa có địa chỉ máy chủ. Hãy đặt EXPO_PUBLIC_API_URL hoặc mở lại bằng Expo Go.',
  NETWORK: 'Không kết nối được máy chủ. Hãy kiểm tra mạng và thử lại.',
  UNCERTAIN: 'Chưa rõ kết quả. Hãy kiểm tra lại trạng thái vé.',
  INVALID_RESPONSE: 'Máy chủ trả về dữ liệu không hợp lệ.',
  BACKEND_UNAVAILABLE: 'Không kết nối được máy chủ đặt vé. Hãy thử lại.',
  BACKEND_INVALID_RESPONSE: 'Máy chủ đặt vé trả về dữ liệu không hợp lệ.',
  HOLD_NOT_FOUND: 'Không tìm thấy mã giữ vé.',
  INVALID_INPUT: 'Dữ liệu gửi lên không hợp lệ.',
  UNKNOWN_SECTION: 'Khu này không còn trong sơ đồ. Hãy tải lại.',
  CUSTOMER_ACTIVE: 'Mã khách này đã có lượt đặt vé.',
  SECTION_FULL: 'Khu này đã hết vé. Bạn có thể đăng ký chờ.',
  SECTION_HAS_SPACE: 'Khu này vừa có vé. Bạn có thể giữ vé ngay.',
  INVALID_STATUS: 'Trạng thái vé không cho phép thao tác này.',
  HOLD_EXPIRED: 'Lượt giữ chỗ đã hết hạn.',
  SNAPSHOT_WRITE_FAILED: 'Không lưu được thay đổi. Bạn có thể thử lại.',
  RATE_LIMIT: 'Bạn thao tác hơi nhanh. Vui lòng thử lại sau.',
  HOLD_FORBIDDEN: 'Mã bí mật thiếu hoặc không đúng.',
  CATALOG_UNAVAILABLE: 'Chưa đọc được dữ liệu giá vé. Hãy thử lại.',
  SUPPORT_UNAVAILABLE: 'Chưa tạo được phiếu hỗ trợ. Hãy thử lại.',
  LIMIT: 'Bạn có 20 lượt đang mở. Hãy hoàn tất một lượt trước khi đặt thêm.',
  STORAGE: 'Không lưu được vé trên máy. Bạn vẫn dùng được vé trong phiên này.',
}

export function failure(code: string, message?: string): CoreError {
  return { code, message: message ?? (Object.hasOwn(messages, code) ? messages[code] : 'Hệ thống đặt vé đang gặp lỗi.') }
}

export function asError(error: unknown): CoreError {
  return error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
    && 'message' in error && typeof error.message === 'string' ? { code: error.code, message: error.message }
    : failure('NETWORK')
}

export function validHold(value: unknown): value is Hold {
  const h = value as Hold | null
  return !!h && Number.isSafeInteger(h.hold_id) && h.hold_id > 0 &&
    typeof h.customer_id === 'string' && !!h.customer_id.trim() &&
    typeof h.section_id === 'string' && !!h.section_id.trim() &&
    typeof h.status === 'string' && Object.hasOwn(statusLabels, h.status) &&
    Number.isSafeInteger(h.created_at) && (h.expires_at === null || Number.isSafeInteger(h.expires_at)) &&
    (h.remaining_ms === undefined || Number.isFinite(h.remaining_ms) && h.remaining_ms >= 0) &&
    (h.requires_token === undefined || typeof h.requires_token === 'boolean')
}

export function newId() {
  // Expo dùng bộ tạo UUID gốc trên Hermes. Web qua HTTP nội bộ có thể thiếu randomUUID.
  if (process.env.EXPO_OS !== 'web' || typeof globalThis.crypto?.randomUUID === 'function') return uuid.v4()
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = bytes[6] & 15 | 64
  bytes[8] = bytes[8] & 63 | 128
  return Array.from(bytes, (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0')).join('')
}

async function sessionId() {
  const key = 'ticket-session'
  const saved = await read(key).catch(() => null)
  if (saved && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(saved)) return saved
  const id = newId()
  await write(key, id).catch(() => {}) // Khi kho hỏng, chỉ giữ mã phiên trong bộ nhớ.
  return id
}

let session: Promise<string> | undefined

type Options = { signal?: AbortSignal; post?: object | true; token?: string }
export async function request<T>(path: string, { signal, post, token }: Options = {}): Promise<T> {
  if (!serverUrl) throw failure('CONFIG')
  const mutation = !!post && path !== '/advisor'
  const invalid = failure(mutation ? 'UNCERTAIN' : 'INVALID_RESPONSE')
  const headers: Record<string, string> = {}
  if (post) headers['X-Ticket-Session'] = await (session ??= sessionId())
  if (token) headers['X-Hold-Token'] = token
  if (typeof post === 'object') headers['Content-Type'] = 'application/json'
  if (signal?.aborted) throw failure('NETWORK')

  const controller = new AbortController()
  const abort = () => controller.abort()
  // Một số bộ chuyển tiếp vẫn chờ đọc JSON sau khi nhận lệnh hủy.
  const stopped = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(failure('NETWORK')), { once: true })
  })
  signal?.addEventListener('abort', abort)
  // Trợ lý có thể hỏi lần lượt hai dịch vụ bên ngoài, mỗi bên tối đa sáu giây.
  const timer = setTimeout(abort, path === '/advisor' ? 15_000 : 8000)
  let response: Response
  let body
  try {
    response = await Promise.race([stopped, fetch(serverUrl + '/api' + path, {
      method: post ? 'POST' : 'GET', headers, signal: controller.signal,
      body: typeof post === 'object' ? JSON.stringify(post) : undefined,
    })])
    body = await Promise.race([stopped, response.json()])
  } catch (error) {
    if (error instanceof SyntaxError) throw invalid
    throw failure(mutation ? 'UNCERTAIN' : 'NETWORK')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }

  if (path.startsWith('/catalog/') && response.ok) {
    if (path === '/catalog/matches' ? Array.isArray(body)
      : Array.isArray(body?.geometry?.sections) && Array.isArray(body?.offers)) return body
    throw invalid
  }
  if (typeof body?.ok !== 'boolean' || body.ok !== response.ok || typeof body.code !== 'string' ||
      !body.code.trim() || body.ok !== (body.code === 'OK') || !('value' in body)) throw invalid
  if (!body.ok) {
    if (body.value !== null || mutation && ['BACKEND_UNAVAILABLE', 'BACKEND_INVALID_RESPONSE'].includes(body.code)) throw invalid
    throw failure(body.code)
  }
  const value = body.value
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid
  if (path === '/sections' && !Array.isArray(value.sections) ||
      path === '/overview' && (!value.totals || !Array.isArray(value.sections) || !Array.isArray(value.recent)) ||
      path === '/advisor' && (typeof value.answer !== 'string' || !Array.isArray(value.sections)) ||
      path === '/support/tickets' && typeof value.code !== 'string') throw invalid
  return value
}
