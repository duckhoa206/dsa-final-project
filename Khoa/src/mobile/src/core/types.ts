// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Kiểu dữ liệu chung của ứng dụng và nhãn vé

export type Section = {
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

// Lượt vừa đóng trên máy này. waited là bị hủy khi còn xếp hàng, promoted là mã lượt chờ nhận vé thay.
export type Outcome = { hold: Hold; waited: boolean; promoted?: number }

// Nhật ký hiện trong nút chuông. PROMOTED là lượt chờ được cấp vé, LEFT là tự rời hàng chờ.
export const noticeKinds = {
  HELD: 'đã được giữ', WAITING: 'đã vào hàng chờ', PROMOTED: 'đã được cấp vé', CONFIRMED: 'đã xác nhận',
  CANCELLED: 'đã hủy', LEFT: 'đã rời hàng chờ', EXPIRED: 'đã hết hạn giữ',
} as const
export type NoticeKind = keyof typeof noticeKinds
export type Notice = { hold_id: number; section_id: string; kind: NoticeKind; at: number; seen: boolean }
export const noticeTitle = ({ hold_id, kind }: Notice) => `Mã ${hold_id} ${noticeKinds[kind]}`

export function noticeTime(at: number) {
  const date = new Date(at)
  const pad = (value: number) => String(value).padStart(2, '0')
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  return date.toDateString() === new Date().toDateString() ? time : `${time} ngày ${pad(date.getDate())}/${pad(date.getMonth() + 1)}`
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

export type SupportTopic = 'payment' | 'seat_conflict' | 'refund' | 'group'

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

export const stages = ['Vòng bảng', 'Vòng 32 đội', 'Vòng 16 đội', 'Tứ kết', 'Bán kết', 'Tranh hạng ba', 'Chung kết'] as const
export type Stage = typeof stages[number]

export type Match = {
  number: number
  stage: Stage
  date: string
  home: string
  away: string
  score: string
  group_name?: string | null
  extra_time?: boolean
  home_penalties?: number | null
  away_penalties?: number | null
  stadium: string
}

export type SeatOffer = {
  id: string
  stadiumSection: string
  row: string
  priceCents: number
  sectionId?: string
  number?: number
  capacity?: number
}

// Khu bán nhiều vé (sức chứa lớn hơn 1) không gắn với một ghế cụ thể.
export const zoneOf = (inventory: Inventory | null, sectionId?: string) =>
  inventory?.sections.find(section => section.section_id === sectionId && section.capacity > 1)

export const sectionLabel = (offers: readonly SeatOffer[], sectionId: string) => {
  const offer = offers.find(item => item.sectionId === sectionId)
  return offer ? `Phân khu ${offer.stadiumSection}` : `Khu ${sectionId}`
}

export const statusLabels: Record<string, string> = {
  HELD: 'Đang giữ chỗ', CONFIRMED: 'Đã xác nhận', WAITING: 'Đang chờ',
  CANCELLED: 'Đã hủy', EXPIRED: 'Đã hết hạn',
}

export type StadiumGeometry = {
  width: number
  height: number
  sections: {
    number: string; outline: string; x: number; y: number; rotation: number; verticalLabel: boolean
  }[]
}
export type Stadium = { geometry: StadiumGeometry; offers: SeatOffer[] }
export type OwnedTicket = { hold: Hold; deadline: number | null; owned: boolean; promoted: boolean }
export type CoreError = { code: string; message: string }
export type AdvisorMessage = {
  id: string
  question: string
  status: 'pending' | 'done' | 'error' | 'stopped'
  result?: AdvisorResult
  error?: string
  ticketCode?: string
  supportPending?: boolean
  supportError?: string
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const formatPrice = (cents: number) => usd.format(cents / 100)
