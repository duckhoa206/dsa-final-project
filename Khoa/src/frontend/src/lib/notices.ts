// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Nhật ký thông báo vé của trình duyệt này, hiện trong nút chuông

import { useSyncExternalStore } from 'react'
import type { Hold } from '../api/tickets'
import { persist } from './my-tickets'

const titles = {
  HELD: 'đã được giữ', WAITING: 'đã vào hàng chờ', PROMOTED: 'đã được cấp vé', CONFIRMED: 'đã xác nhận',
  CANCELLED: 'đã hủy', LEFT: 'đã rời hàng chờ', EXPIRED: 'đã hết hạn giữ',
}
export type NoticeKind = keyof typeof titles
export type Notice = {
  holdId: number; customerId: string; sectionId: string; kind: NoticeKind; at: number; seen: boolean
}

const storageKey = 'dsa-notices-v1'
const limit = 20
const listeners = new Set<() => void>()
let notices = read() ?? []

function read(): Notice[] | null {
  if (!persist) return null
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(saved) ? saved.filter((item): item is Notice =>
      typeof item?.holdId === 'number' && typeof item.sectionId === 'string' && typeof item.at === 'number' && item.kind in titles) : []
  } catch { return null }
}

function change(update: (current: Notice[]) => Notice[]) {
  // Đọc lại trước khi ghi để không mất thông báo của thẻ trình duyệt khác.
  notices = update(read() ?? notices).slice(0, limit)
  if (persist) try { localStorage.setItem(storageKey, JSON.stringify(notices)) } catch { /* Phiên hiện tại vẫn dùng được. */ }
  listeners.forEach(listener => listener())
}

// Nhiều nơi cùng theo dõi một lượt nên mỗi thay đổi chỉ ghi một lần.
export function addNotice(hold: Hold, kind = hold.status as NoticeKind) {
  const { hold_id: holdId, customer_id: customerId, section_id: sectionId } = hold
  if (!(kind in titles)) return
  change(current => current.some(item => item.holdId === holdId && item.customerId === customerId && item.kind === kind)
    ? current : [{ holdId, customerId, sectionId, kind, at: Date.now(), seen: false }, ...current])
}

export const dropNotices = (holdId: number) => change(current => current.filter(item => item.holdId !== holdId))
export function markNoticesSeen() {
  if (notices.some(item => !item.seen)) change(current => current.map(item => ({ ...item, seen: true })))
}

export const noticeTitle = ({ holdId, kind }: Notice) => `Mã ${holdId} ${titles[kind]}`

export function noticeTime(at: number) {
  const date = new Date(at)
  const pad = (value: number) => String(value).padStart(2, '0')
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  return date.toDateString() === new Date().toDateString() ? time : `${time} ngày ${pad(date.getDate())}/${pad(date.getMonth() + 1)}`
}

export function useNotices() {
  return useSyncExternalStore(listener => {
    const sync = (event: StorageEvent) => {
      if (event.key !== storageKey) return
      notices = read() ?? notices
      listener()
    }
    listeners.add(listener)
    window.addEventListener('storage', sync)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', sync)
    }
  }, () => notices)
}
