// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Các lượt tạo trên trình duyệt này

export type MyTicket = {
  holdId: number
  token: string
  customerId?: string
  // Trạng thái lần cuối nhìn thấy, để nhận ra lượt chờ vừa được cấp vé.
  status?: string
  promoted?: boolean
}

const storageKey = 'dsa-my-tickets-v1'
const activeKey = 'dsa-active-hold'
const limit = 20
// Bản trong bộ nhớ dùng khi trình duyệt chặn localStorage hoặc đang chạy dữ liệu mẫu.
let memory: MyTicket[] = []
export let persist = true
const listeners = new Set<() => void>()

// Dữ liệu mẫu đặt lại mỗi lần tải trang nên không ghi đè vé thật đã lưu.
export function keepInMemoryOnly() {
  persist = false
}

export function listTickets(): MyTicket[] {
  if (persist) {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
      if (Array.isArray(saved)) {
        return saved.filter((item): item is MyTicket =>
          typeof item?.holdId === 'number' && typeof item?.token === 'string')
      }
    } catch { /* Dùng bản trong bộ nhớ. */ }
  }
  return memory
}

function save(tickets: MyTicket[]) {
  memory = tickets
  if (!persist) return
  try {
    localStorage.setItem(storageKey, JSON.stringify(tickets))
  } catch { /* Phiên hiện tại vẫn dùng được. */ }
}

const notify = () => listeners.forEach(listener => listener())

export function subscribeTickets(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function rememberTicket(ticket: MyTicket) {
  save([ticket, ...listTickets().filter(item => item.holdId !== ticket.holdId)].slice(0, limit))
  notify()
}

export function updateTicket(holdId: number, changes: Partial<MyTicket>) {
  save(listTickets().map(item => item.holdId === holdId ? { ...item, ...changes } : item))
}

export function forgetTicket(holdId: number) {
  save(listTickets().filter(item => item.holdId !== holdId))
}

export function storedToken(holdId: number): string | undefined {
  return listTickets().find(item => item.holdId === holdId)?.token || undefined
}

// Lượt đang thao tác trong thẻ trình duyệt này, để tải lại trang không mất.
export function readActiveHold(): string | null {
  try { return persist ? sessionStorage.getItem(activeKey) : null } catch { return null }
}

export function writeActiveHold(holdId: number | null) {
  try {
    if (holdId === null) sessionStorage.removeItem(activeKey)
    else if (persist) sessionStorage.setItem(activeKey, String(holdId))
  } catch { /* Chỉ mất khả năng khôi phục sau khi tải lại. */ }
}
