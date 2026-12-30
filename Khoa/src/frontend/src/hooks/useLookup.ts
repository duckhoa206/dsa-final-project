// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Tra mã, xác nhận và hủy lượt

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Dispatch, FormEvent, SetStateAction } from 'react'
import { errorMessage } from '../api/tickets'
import type { Hold, Release, TicketsClient } from '../api/tickets'
import { storedToken } from '../lib/my-tickets'
import { announceOutcome } from '../lib/outcomes'

type Options = {
  tickets: TicketsClient
  active: boolean
  // Mã trên địa chỉ trang, ví dụ /tra-ve?ma=12.
  code?: string
  showCode: (code: string, replace?: boolean) => void
  onReleases: Dispatch<SetStateAction<Hold | null>>
  refreshInventory: () => Promise<void>
}

export function useLookup({ tickets, active, code, showCode, onReleases, refreshInventory }: Options) {
  const lookupPending = useRef(false)
  const [lookupId, setLookupId] = useState('')
  const [lookupToken, setLookupToken] = useState('')
  const [lookupResult, setLookupResult] = useState<Hold | null>(null)
  const [lookupError, setLookupError] = useState('')
  const [lookingUp, setLookingUp] = useState(false)
  const [updatingHold, setUpdatingHold] = useState(false)
  const [promoted, setPromoted] = useState<Hold | null>(null)

  const lookupDeadline = useMemo(() => lookupResult?.status === 'HELD' && lookupResult.remaining_ms != null
    ? Date.now() + lookupResult.remaining_ms : null, [lookupResult])
  useEffect(() => {
    if (!active || lookupDeadline === null || !lookupResult) return
    const id = lookupResult.hold_id
    let cancelled = false
    let retry: number
    async function updateStatus() {
      if (lookupPending.current) {
        retry = window.setTimeout(updateStatus, 1000)
        return
      }
      try {
        const next = await tickets.lookupHold(String(id))
        if (!cancelled) setLookupResult(current => current === lookupResult ? next : current)
      } catch {
        if (!cancelled) retry = window.setTimeout(updateStatus, 3000)
      }
    }
    const timeout = window.setTimeout(updateStatus, Math.max(200, lookupDeadline - Date.now() + 150))
    return () => { cancelled = true; window.clearTimeout(timeout); window.clearTimeout(retry) }
  }, [lookupResult, lookupDeadline, active, tickets])

  // Lượt có mã bí mật mà trình duyệt này không lưu thì phải nhập tay.
  const needsToken = Boolean(lookupResult?.requires_token && !storedToken(lookupResult.hold_id))
  const enteredToken = needsToken ? lookupToken.trim().toLowerCase() : undefined
  useEffect(() => { setLookupToken('') }, [lookupResult?.hold_id])
  const shownId = useRef<number | null>(null)
  shownId.current = lookupResult?.hold_id ?? null

  const search = useCallback(async (value: string) => {
    if (lookupPending.current) return false
    setLookupResult(null)
    setLookupError('')
    setPromoted(null)
    const id = value.trim()
    if (!/^0*[1-9][0-9]*$/.test(id)) {
      setLookupError('Nhập mã giữ vé là số nguyên dương.')
      return false
    }
    lookupPending.current = true
    setLookingUp(true)
    try {
      setLookupResult(await tickets.lookupHold(id))
      return true
    } catch (error) {
      setLookupError(errorMessage(error))
      return false
    } finally {
      lookupPending.current = false
      setLookingUp(false)
    }
  }, [tickets])

  // Mở trang bằng địa chỉ có mã thì tra luôn.
  useEffect(() => {
    if (!active || !code || shownId.current === Number(code)) return
    setLookupId(code)
    void search(code)
  }, [active, code, search])

  async function submitLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (await search(lookupId)) showCode(String(Number(lookupId.trim())), true)
  }

  function showHold(result: Hold) {
    setLookupId(String(result.hold_id))
    setLookupResult(result)
    shownId.current = result.hold_id
    setLookupError('')
    setPromoted(null)
    showCode(String(result.hold_id))
  }

  function updateAfterReleases(releases: Release[]) {
    function updated(current: Hold | null) {
      if (!current) return null
      for (const release of releases) {
        if (release.hold.hold_id === current.hold_id) return release.hold
        if (release.promoted?.hold_id === current.hold_id) return release.promoted
      }
      return current
    }
    onReleases(updated)
    setLookupResult(updated)
  }

  async function updateLookup(action: 'confirm' | 'cancel') {
    const operations = tickets.operations
    if (!operations || !lookupResult || lookupPending.current) return
    const id = lookupResult.hold_id
    lookupPending.current = true
    setUpdatingHold(true)
    setLookupError('')
    setPromoted(null)
    try {
      if (action === 'confirm') {
        const confirmed = await operations.confirmHold(id, enteredToken)
        setLookupResult(confirmed)
        announceOutcome({ hold: confirmed })
        onReleases(current => current?.hold_id === id ? confirmed : current)
      } else {
        const release = await operations.cancelHold(id, enteredToken)
        updateAfterReleases([release])
        announceOutcome({ hold: release.hold, promoted: release.promoted?.hold_id, waited: lookupResult.status === 'WAITING' })
        setPromoted(release.promoted)
      }
    } catch (error) {
      setLookupError(errorMessage(error))
    } finally {
      await refreshInventory()
      lookupPending.current = false
      setUpdatingHold(false)
    }
  }

  return {
    lookupId, setLookupId, lookupToken, setLookupToken, lookupResult, lookupError,
    lookingUp, updatingHold, promoted, lookupDeadline, needsToken, enteredToken,
    submitLookup, showHold, updateLookup,
  }
}
