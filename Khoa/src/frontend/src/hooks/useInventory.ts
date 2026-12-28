// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Sức chứa các khu lấy từ máy chủ

import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from '../api/tickets'
import type { Inventory, TicketsClient } from '../api/tickets'

export function useInventory(tickets: TicketsClient) {
  const [inventory, setInventory] = useState<Inventory | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setInventoryError] = useState('')

  const latestInventory = useRef(0)
  const refresh = useCallback(async () => {
    const request = ++latestInventory.current
    setLoading(true)
    setInventoryError('')
    try {
      const next = await tickets.listSections()
      if (request === latestInventory.current) setInventory(next)
    } catch (error) {
      if (request === latestInventory.current) setInventoryError(errorMessage(error))
    } finally {
      if (request === latestInventory.current) setLoading(false)
    }
  }, [tickets])

  useEffect(() => { void refresh() }, [refresh])
  return { inventory, loading, error, refresh, setInventory, setInventoryError, latestInventory }
}

// Làm mới định kỳ khi đang xem sơ đồ.
export function useInventoryPolling(
  tickets: TicketsClient, state: ReturnType<typeof useInventory>, polling: boolean,
) {
  const { setInventory, setInventoryError, latestInventory } = state
  useEffect(() => {
    if (!polling) return
    let cancelled = false
    const timer = window.setInterval(() => {
      if (document.hidden) return
      const request = latestInventory.current
      void tickets.listSections().then(next => {
        if (!cancelled && request === latestInventory.current) {
          setInventory(next)
          setInventoryError('')
        }
      }).catch(() => undefined)
    }, 5000)
    return () => {
      window.clearInterval(timer)
      cancelled = true
    }
  }, [polling, tickets, setInventory, setInventoryError, latestInventory])
}
