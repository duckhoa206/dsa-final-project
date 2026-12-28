// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Lưu mã bí mật của các lượt tạo trên trình duyệt này

type Ticket = { holdId: number; token: string }

const storageKey = 'dsa-my-tickets-v1'
const limit = 20
// Bản trong bộ nhớ dùng khi trình duyệt chặn localStorage.
let memory: Ticket[] = []

function read(): Ticket[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (Array.isArray(saved)) {
      return saved.filter((item): item is Ticket =>
        typeof item?.holdId === 'number' && typeof item?.token === 'string')
    }
  } catch { /* Dùng bản trong bộ nhớ. */ }
  return memory
}

export function rememberToken(holdId: number, token: string) {
  memory = [{ holdId, token }, ...read().filter(item => item.holdId !== holdId)].slice(0, limit)
  try {
    localStorage.setItem(storageKey, JSON.stringify(memory))
  } catch { /* Phiên hiện tại vẫn dùng được. */ }
}

export function storedToken(holdId: number): string | undefined {
  return read().find(item => item.holdId === holdId)?.token
}
