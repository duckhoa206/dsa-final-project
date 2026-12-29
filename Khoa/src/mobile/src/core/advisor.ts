// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Hỏi trợ lý, che thông tin riêng tư và tạo phiếu hỗ trợ

import { useEffect, useRef, useState } from 'react'
import { asError, newId, request } from './api'
import type { AdvisorMessage, AdvisorResult } from './types'

function redact(text: string) {
  return text.trim().replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, '[email ẩn]')
    .replace(/(?:\+?\d[\s().-]*){8,19}\d/g, '[số ẩn]')
    .replace(/\b(?:cvv|cvc|otp|mã bảo mật)\s*[:=-]?\s*\d{3,8}\b/gi, '[mã ẩn]')
    .slice(0, 300)
}

export function useAdvisor() {
  const [messages, setMessages] = useState<AdvisorMessage[]>([])
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])

  function update(id: string, fields: Partial<AdvisorMessage>) {
    setMessages(items => items.map(item => item.id === id ? { ...item, ...fields } : item))
  }

  async function send(text: string) {
    const question = redact(text)
    if (!question || current.current) return
    const id = newId()
    const task = current.current = new AbortController()
    setMessages(items => [...items.slice(-19), { id, question, status: 'pending' }])
    try {
      const result = await request<AdvisorResult>('/advisor', { post: { question }, signal: task.signal })
      if (!task.signal.aborted) update(id, { status: 'done', result })
    } catch (error) {
      if (!task.signal.aborted) update(id, { status: 'error', error: asError(error).message })
    } finally {
      if (current.current === task) current.current = null
    }
  }

  async function createSupport(id: string) {
    const message = messages.find(item => item.id === id)
    const topic = message?.result?.support_topic
    if (current.current || !topic || message?.ticketCode) return
    const task = current.current = new AbortController()
    update(id, { supportPending: true, supportError: undefined })
    try {
      const result = await request<{ code: string }>('/support/tickets', { post: { topic }, signal: task.signal })
      if (!task.signal.aborted) update(id, { ticketCode: result.code, supportPending: false })
    } catch (error) {
      const { code, message } = asError(error)
      if (!task.signal.aborted) update(id, {
        supportPending: false, supportError: code === 'UNCERTAIN' ? 'Chưa rõ phiếu hỗ trợ đã được tạo chưa.' : message,
      })
    } finally {
      if (current.current === task) current.current = null
    }
  }

  function stop() {
    current.current?.abort()
    current.current = null
    setMessages(items => items.map(item => item.status === 'pending' ? { ...item, status: 'stopped' }
      : item.supportPending ? { ...item, supportPending: false, supportError: 'Chưa rõ phiếu hỗ trợ đã được tạo chưa.' } : item))
  }

  function clear() {
    stop()
    setMessages([])
  }

  const busy = messages.some(item => item.status === 'pending' || item.supportPending)
  return { messages, busy, send, stop, createSupport, clear }
}
