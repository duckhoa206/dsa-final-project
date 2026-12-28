// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Theo dõi trạng thái các vé của trình duyệt này

import { useCallback, useEffect, useRef, useState } from 'react'
import { isMissingHold } from '../api/tickets'
import type { Hold, TicketsClient } from '../api/tickets'
import { forgetTicket, listTickets, subscribeTickets, updateTicket } from '../lib/my-tickets'

export type OwnedTicket = { hold: Hold; receivedAt: number; promoted: boolean }

const isOpen = (status: string) => status === 'HELD' || status === 'WAITING'

export function useMyTickets(tickets: TicketsClient) {
  const [owned, setOwned] = useState<OwnedTicket[]>([])
  const known = useRef(new Map<number, OwnedTicket>())
  const running = useRef(false)
  const again = useRef(false)

  const refresh = useCallback(async () => {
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
            forgetTicket(ticket.holdId)
            known.current.delete(ticket.holdId)
            return
          }
          const promoted = Boolean(ticket.promoted || ticket.status === 'WAITING' && hold.status === 'HELD')
          updateTicket(ticket.holdId, { status: hold.status, customerId: hold.customer_id, promoted })
          known.current.set(ticket.holdId, { hold, receivedAt: Date.now(), promoted })
        } catch (error) {
          if (!isMissingHold(error)) return
          forgetTicket(ticket.holdId)
          known.current.delete(ticket.holdId)
        }
      }))
      setOwned(listTickets().flatMap(ticket => known.current.get(ticket.holdId) ?? []))
    } while (again.current)
    running.current = false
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
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('storage', update)
    }
  }, [refresh])

  return owned
}
