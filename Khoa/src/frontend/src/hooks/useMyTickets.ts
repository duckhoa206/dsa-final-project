// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Theo dõi trạng thái các vé của trình duyệt này

import { useCallback, useEffect, useRef, useState } from 'react'
import { isMissingHold } from '../api/tickets'
import type { Hold, TicketsClient } from '../api/tickets'
import { forgetTicket, listTickets, subscribeTickets, updateTicket } from '../lib/my-tickets'
import { addNotice, dropNotices } from '../lib/notices'
import { announceOutcome } from '../lib/outcomes'

export type OwnedTicket = { hold: Hold; receivedAt: number; promoted: boolean }

const isOpen = (status: string) => status === 'HELD' || status === 'WAITING'

export function useMyTickets(tickets: TicketsClient) {
  const [owned, setOwned] = useState<OwnedTicket[]>([])
  const known = useRef(new Map<number, OwnedTicket>())
  const running = useRef(false)
  const again = useRef(false)
  const dueTimer = useRef<number>(undefined)

  const refresh = useCallback(async () => {
    const forget = (holdId: number) => {
      forgetTicket(holdId)
      dropNotices(holdId)
      known.current.delete(holdId)
    }
    if (running.current) {
      again.current = true
      return
    }
    running.current = true
    do {
      again.current = false
      await Promise.all(listTickets().map(async ticket => {
        const previous = known.current.get(ticket.holdId)
        // Lượt đã đóng không đổi trạng thái nữa nên chỉ cần đọc một lần.
        if (previous && !isOpen(previous.hold.status)) return
        try {
          const hold = await tickets.lookupHold(String(ticket.holdId))
          // Dữ liệu máy chủ làm lại thì mã cũ có thể thuộc về người khác.
          if (ticket.customerId && hold.customer_id !== ticket.customerId ||
              ticket.token && hold.requires_token === false) {
            forget(ticket.holdId)
            return
          }
          const promoted = Boolean(ticket.promoted || ticket.status === 'WAITING' && hold.status === 'HELD')
          updateTicket(ticket.holdId, { status: hold.status, customerId: hold.customer_id, promoted })
          if (ticket.status && ticket.status !== hold.status) {
            addNotice(hold, ticket.status !== 'WAITING' ? undefined
              : hold.status === 'HELD' ? 'PROMOTED' : hold.status === 'CANCELLED' ? 'LEFT' : undefined)
          }
          // Cả khi vé hết hạn lúc người dùng đang ở trang khác hoặc đã đóng trang.
          if (hold.status === 'EXPIRED' && ticket.status && isOpen(ticket.status)) announceOutcome({ hold })
          known.current.set(ticket.holdId, { hold, receivedAt: Date.now(), promoted })
        } catch (error) {
          if (!isMissingHold(error)) return
          forget(ticket.holdId)
        }
      }))
      setOwned(listTickets().flatMap(ticket => known.current.get(ticket.holdId) ?? []))
    } while (again.current)
    running.current = false
    // Đọc lại ngay khi vé gần nhất hết giờ, không đợi tới nhịp 3 giây kế tiếp.
    window.clearTimeout(dueTimer.current)
    const due = Math.min(...[...known.current.values()].flatMap(({ hold, receivedAt }) =>
      hold.status === 'HELD' && hold.remaining_ms != null ? receivedAt + hold.remaining_ms - Date.now() : []))
    if (due < 3000) dueTimer.current = window.setTimeout(() => { if (!document.hidden) void refresh() }, Math.max(250, due + 150))
  }, [tickets])

  useEffect(() => {
    const update = () => { if (!document.hidden) void refresh() }
    update()
    const unsubscribe = subscribeTickets(update)
    const timer = window.setInterval(update, 3000)
    document.addEventListener('visibilitychange', update)
    window.addEventListener('storage', update)
    return () => {
      unsubscribe()
      window.clearInterval(timer)
      window.clearTimeout(dueTimer.current)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('storage', update)
    }
  }, [refresh])

  return owned
}
