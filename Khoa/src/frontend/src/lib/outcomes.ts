// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Hàng đợi thông báo kết quả xác nhận, hủy và hết hạn vé

import { useSyncExternalStore } from 'react'
import type { Hold } from '../api/tickets'
import { updateTicket } from './my-tickets'
import { addNotice } from './notices'

// promoted là mã lượt chờ vừa nhận vé, waited là lượt bị hủy khi còn đang xếp hàng.
export type Outcome = { hold: Hold; promoted?: number; waited?: boolean }

let queue: readonly Outcome[] = []
const announced = new Set<string>()
const listeners = new Set<() => void>()

function publish(next: readonly Outcome[]) {
  queue = next
  listeners.forEach(listener => listener())
}

// Trang đặt vé và danh sách vé cùng theo dõi một lượt nên có thể báo trùng.
export function announceOutcome(outcome: Outcome) {
  const { hold_id, customer_id, status } = outcome.hold
  const key = `${hold_id}/${customer_id}/${status}`
  if (announced.has(key)) return
  announced.add(key)
  // Ghi lại ngay để tải lại trang không báo lần nữa.
  updateTicket(hold_id, { status })
  addNotice(outcome.hold, outcome.waited ? 'LEFT' : undefined)
  publish([...queue, outcome])
}

export const dismissOutcome = () => publish(queue.slice(1))

export function useOutcomes() {
  return useSyncExternalStore(listener => {
    listeners.add(listener)
    return () => { listeners.delete(listener) }
  }, () => queue)
}
