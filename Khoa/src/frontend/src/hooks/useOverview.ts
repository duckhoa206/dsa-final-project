// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Lấy số liệu tổng quan định kỳ

import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from '../api/tickets'
import type { Overview, TicketsClient } from '../api/tickets'

const interval = 5000

export function useOverview(tickets: TicketsClient) {
  // Khi mất kết nối, data giữ số liệu cũ và error cho biết chưa cập nhật được.
  const [data, setData] = useState<{ overview: Overview; receivedAt: number } | null>(null)
  const [error, setError] = useState('')
  const latest = useRef(0)

  const refresh = useCallback(async () => {
    const request = ++latest.current
    try {
      const overview = await tickets.overview()
      if (request !== latest.current) return
      setData({ overview, receivedAt: Date.now() })
      setError('')
    } catch (failure) {
      if (request === latest.current) setError(errorMessage(failure))
    }
  }, [tickets])

  useEffect(() => {
    const update = () => { if (!document.hidden) void refresh() }
    update()
    const timer = window.setInterval(update, interval)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [refresh])

  // Tải lại ngay khi lượt sắp hết hạn về 0.
  useEffect(() => {
    const remaining = data?.overview.next_expiring?.remaining_ms
    if (remaining == null) return
    const timer = window.setTimeout(() => void refresh(), Math.max(200, remaining + 150))
    return () => window.clearTimeout(timer)
  }, [data, refresh])

  return { data, error, refresh }
}
