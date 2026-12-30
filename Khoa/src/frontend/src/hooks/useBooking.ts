// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Luồng chọn vị trí, giữ và xác nhận vé

import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { errorMessage } from '../api/tickets'
import type { Hold, Inventory, TicketsClient } from '../api/tickets'
import type { SeatOffer } from '../data/demo-seats'
import { announceOutcome } from '../lib/outcomes'
import { listTickets, readActiveHold, storedToken, writeActiveHold } from '../lib/my-tickets'

type Options = {
  tickets: TicketsClient
  offers: readonly SeatOffer[]
  inventory: Inventory | null
  loading: boolean
  inventoryError: string
  refreshInventory: () => Promise<void>
  leave: () => void
}

export function useBooking({ tickets, offers, inventory, loading, inventoryError, refreshInventory, leave }: Options) {
  const [activeOffer, setActiveOffer] = useState<SeatOffer | null>(null)
  const [previewSection, setPreviewSection] = useState<string | null>(null)
  const holdPending = useRef(false)
  const customerField = useRef<HTMLInputElement>(null)
  const [customerId, setCustomerId] = useState('')
  const [hold, setHold] = useState<Hold | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [holdDeadline, setHoldDeadline] = useState<number | null>(null)
  const [sending, setSending] = useState(false)
  const [holdError, setHoldError] = useState('')

  const sectionId = activeOffer?.sectionId
  const selected = inventory?.sections.find(section => section.section_id === sectionId)
  const activeHold = hold?.section_id === sectionId ? hold : null
  const bookingStep = activeHold?.status === 'CONFIRMED' ? 3
    : reviewing && activeHold?.status === 'HELD' ? 2 : 1
  const canWait = Boolean(tickets.operations && selected?.available === 0)
  const canHold = !sending && !loading && !inventoryError && (Boolean(selected?.available) || canWait)

  const restored = useRef(false)
  const touched = useRef(false)

  function receiveBookingHold(result: Hold | null) {
    writeActiveHold(result && (result.status === 'HELD' || result.status === 'WAITING') ? result.hold_id : null)
    setHold(result)
    setHoldDeadline(result?.remaining_ms == null ? null : Date.now() + result.remaining_ms)
  }

  // Tải lại trang khi đang giữ hoặc đang chờ thì mở lại đúng lượt đó.
  useEffect(() => {
    if (restored.current || !offers.length) return
    restored.current = true
    const id = readActiveHold()
    if (!id) return
    void tickets.lookupHold(id).then(found => {
      const offer = offers.find(item => item.sectionId === found.section_id)
      const mine = listTickets().find(item => item.holdId === found.hold_id)
      if (touched.current || !offer || !storedToken(found.hold_id) ||
          mine?.customerId !== found.customer_id ||
          found.status !== 'HELD' && found.status !== 'WAITING') return
      setActiveOffer(offer)
      receiveBookingHold(found)
    }).catch(() => undefined)
  }, [offers, tickets])

  useEffect(() => {
    if (!hold || sending || (hold.status !== 'HELD' && hold.status !== 'WAITING')) return
    let cancelled = false
    let timer: number
    const delay = hold.status === 'WAITING' ? 3000
      : holdDeadline === null ? 3000 : Math.max(250, holdDeadline - Date.now() + 150)

    async function checkStatus() {
      try {
        const next = await tickets.lookupHold(String(hold!.hold_id))
        if (cancelled) return
        if (next.status !== hold!.status || next.remaining_ms != null && holdDeadline === null) {
          receiveBookingHold(next)
          if (next.status === 'EXPIRED') announceOutcome({ hold: next })
          void refreshInventory()
          return
        }
      } catch {
        if (cancelled) return
      }
      timer = window.setTimeout(checkStatus, 3000)
    }

    timer = window.setTimeout(checkStatus, delay)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [hold, holdDeadline, refreshInventory, sending, tickets])

  async function openOffer(offer: SeatOffer | null) {
    if (holdPending.current || sending) return false
    if (offer?.id === activeOffer?.id && activeHold && ['HELD', 'WAITING', 'CONFIRMED'].includes(activeHold.status)) {
      return true
    }
    touched.current = true
    const operations = tickets.operations
    const existing = hold?.status === 'HELD' && operations ? hold : null
    const available = inventory?.sections.find(section => section.section_id === offer?.sectionId)?.available ?? 0
    const shouldReserve = Boolean(offer?.sectionId && operations && available > 0)
    holdPending.current = true
    setSending(true)
    setHoldError('')
    try {
      if (existing && operations) {
        try {
          const release = await operations.cancelHold(existing.hold_id)
          // Đổi sang ghế khác cũng nhả ghế cũ, nhưng người dùng đang chọn tiếp nên không chen ngang.
          if (!offer) announceOutcome({ hold: release.hold, promoted: release.promoted?.hold_id })
        } catch (error) {
          const state = await tickets.lookupHold(String(existing.hold_id))
          if (state.status === 'HELD') throw error
          if (state.status === 'EXPIRED' || !offer && state.status === 'CANCELLED') announceOutcome({ hold: state })
        }
      }
      receiveBookingHold(null)
      setActiveOffer(offer)
      setPreviewSection(null)
      setCustomerId('')
      setReviewing(false)
      if (shouldReserve && offer?.sectionId) {
        receiveBookingHold(await tickets.createHold(offer.sectionId, `web-${crypto.randomUUID()}`))
      }
      return true
    } catch (error) {
      setHoldError(errorMessage(error))
      return false
    } finally {
      if (shouldReserve || existing) await refreshInventory()
      holdPending.current = false
      setSending(false)
    }
  }

  function selectSection(id: string) {
    const offer = offers.find(seat => seat.sectionId === id)
    if (offer) void openOffer(activeOffer?.id === offer.id ? null : offer)
  }

  async function submitHold(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (holdPending.current || !canHold || !sectionId) return
    const customer = customerId.trim()
    if (!customer) {
      setHoldError('Nhập mã khách để đặt vé.')
      customerField.current?.focus()
      return
    }
    holdPending.current = true
    setSending(true)
    setHoldError('')
    try {
      receiveBookingHold(await (canWait && tickets.operations
        ? tickets.operations.joinWaitlist(sectionId, customer)
        : tickets.createHold(sectionId, customer)))
    } catch (error) {
      setHoldError(errorMessage(error))
    } finally {
      await refreshInventory()
      holdPending.current = false
      setSending(false)
    }
  }

  async function confirmBooking() {
    if (holdPending.current || activeHold?.status !== 'HELD' || !tickets.operations || holdDeadline === null) return
    const id = activeHold.hold_id
    holdPending.current = true
    setSending(true)
    setHoldError('')
    try {
      const confirmed = await tickets.operations.confirmHold(id)
      receiveBookingHold(confirmed)
      announceOutcome({ hold: confirmed })
      setReviewing(false)
    } catch (error) {
      setHoldError(errorMessage(error))
      const readBack = await tickets.lookupHold(String(id)).catch(() => null)
      if (readBack) {
        receiveBookingHold(readBack)
        // Mất kết nối giữa chừng thì trạng thái đọc lại mới là kết quả thật.
        if (readBack.status !== 'HELD') announceOutcome({ hold: readBack })
      }
    } finally {
      await refreshInventory()
      holdPending.current = false
      setSending(false)
    }
  }

  function chooseBookingStep(step: number) {
    if (sending) return
    if (step === 0) {
      void openOffer(null).then(released => { if (released) leave() })
    } else if (step === 1 && activeHold?.status === 'CONFIRMED') {
      void openOffer(null)
    } else if (step === 1 || step === 2 && activeHold?.status === 'HELD') {
      setReviewing(step === 2)
    }
  }

  return {
    activeOffer, previewSection, setPreviewSection, customerField, customerId, setCustomerId,
    hold, setHold, reviewing, setReviewing, holdDeadline, sending, holdError, setHoldError,
    sectionId, selected, activeHold, bookingStep, canWait, canHold,
    receiveBookingHold, openOffer, selectSection, submitHold, confirmBooking, chooseBookingStep,
  }
}
