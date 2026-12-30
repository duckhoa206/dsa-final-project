// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Cung cấp trạng thái dùng chung cho các màn hình và dừng tải khi vào nền

import { createContext, createElement, use, useEffect, useState, type PropsWithChildren } from 'react'
import { AppState } from 'react-native'
import { asError, request } from './api'
import { delayUntil, Query, same, Store, useStore } from './store'
import { Tickets } from './tickets'
import type { CoreError, Inventory, Match, Overview, Stadium } from './types'

export * from './types'
export { serverUrl } from './api'
export { useAdvisor } from './advisor'

function createCore() {
  const ready = new Store(false)
  const tickets = new Tickets()
  const inventory = new Query(signal => request<Inventory>('/sections', { signal }), () => 5000)
  const overview = new Query(async signal => {
    const overview = await request<Overview>('/overview', { signal })
    return { overview, receivedAt: Date.now() }
  }, data => {
    const remaining = data?.overview.next_expiring?.remaining_ms
    return delayUntil(data && remaining != null ? data.receivedAt + remaining : null, 5000)
  }, (a, b) => a.overview.next_expiring?.remaining_ms == null && same(a.overview, b.overview))
  const stadium = new Query(signal => request<Stadium>('/catalog/stadiums/metlife', { signal }))
  const matches = new Query(signal => request<Match[]>('/catalog/matches', { signal }))

  function setActive(active: boolean) {
    for (const query of [inventory, overview, stadium, matches]) query.setActive(active)
    tickets.setActive(active && ready.get())
  }
  return { ready, tickets, inventory, overview, stadium, matches, setActive }
}

const Context = createContext<ReturnType<typeof createCore> | null>(null)
function useCore() {
  const core = use(Context)
  if (!core) throw new Error('Cần bọc màn hình trong CoreProvider.')
  return core
}

export function CoreProvider({ children }: PropsWithChildren) {
  const [core] = useState(createCore)
  useEffect(() => {
    let active = AppState.currentState === 'active'
    core.setActive(active)
    const subscription = AppState.addEventListener('change', state => {
      active = state === 'active'
      core.setActive(active)
    })
    void core.tickets.restore().then(() => {
      core.ready.set(true)
      core.tickets.setActive(active)
    })
    return () => {
      active = false
      subscription.remove()
      core.setActive(false)
    }
  }, [core])
  return createElement(Context.Provider, { value: core }, children)
}

function useQuery<T>(query: Query<T>) {
  const state = useStore(query.state)
  useEffect(() => query.watch(), [query])
  return { ...state, refresh: query.refresh }
}
export const useInventory = () => useQuery(useCore().inventory)
export const useOverview = () => useQuery(useCore().overview)
export const useStadium = () => useQuery(useCore().stadium)
export const useMatches = () => useQuery(useCore().matches)

export function useConnection() {
  const { error, loading, refresh } = useInventory()
  const state = loading ? 'checking' : error ? 'offline' : 'online'
  return { state, check: refresh } as const
}

export function useMyTickets() {
  const { tickets, ready } = useCore()
  useEffect(tickets.watch, [tickets])
  return { tickets: useStore(tickets.list), ready: useStore(ready), error: useStore(tickets.error), refresh: tickets.refresh }
}

export function useTicket(holdId: string | number | null | undefined) {
  const id = String(holdId ?? '').trim()
  const query = useCore().tickets.query(/^\d+$/.test(id) ? Number(id) : 0)
  const { data, error, loading, refresh } = useQuery(query)
  // Vé đã đóng thì thôi hỏi định kỳ, nên mở màn chi tiết phải đọc lại một lần.
  useEffect(() => { void query.refresh() }, [query])
  return { ticket: data, missing: error?.code === 'HOLD_NOT_FOUND', error, loading, refresh }
}

export function usePromotion() {
  const { tickets } = useCore()
  useEffect(tickets.watch, [tickets])
  return { hold: useStore(tickets.promotions)[0] ?? null, dismiss: tickets.dismiss }
}

export function useOutcomes() {
  const { tickets } = useCore()
  useEffect(tickets.watch, [tickets])
  return { outcomes: useStore(tickets.outcomes), dismiss: tickets.dismissOutcome }
}

export function useNotices() {
  const { tickets } = useCore()
  const notices = useStore(tickets.notices)
  return { notices, unread: notices.some(item => !item.seen), markSeen: tickets.markSeen }
}

// Khóa ngay trong lần bấm, kể cả khi React chưa kịp vẽ lại nút ở màn hình khác.
const lock = new Store(false)

export function useTicketActions() {
  const { tickets, inventory, overview } = useCore()
  // Màn hình vừa giữ thành công chuyển sang một tấm vé có hook hành động riêng.
  const [error, setError] = useState<CoreError | null>(() => tickets.storageWarning)
  const pending = useStore(lock)
  async function run<T>(execute: () => Promise<T>): Promise<T | null> {
    if (lock.get()) return null
    lock.set(true)
    setError(null)
    try {
      const result = await execute()
      setError(tickets.storageWarning)
      return result
    } catch (cause) {
      setError(asError(cause))
      return null
    } finally {
      lock.set(false)
      inventory.stop()
      void inventory.refresh()
      if (overview.watched) {
        overview.stop()
        void overview.refresh()
      }
    }
  }
  return {
    pending, error, clearError: () => setError(null),
    hold: (sectionId: string) => run(() => tickets.create('/holds', sectionId)),
    joinWaitlist: (sectionId: string) => run(() => tickets.create('/waitlist', sectionId)),
    confirm: (id: number, token?: string) => run(() => tickets.change('confirm', id, token)),
    cancel: (id: number, token?: string) => run(() => tickets.change('cancel', id, token)),
  }
}

export function useCountdown(deadline: number | null | undefined): number | null {
  const [, tick] = useState(0)
  useEffect(() => {
    if (deadline == null) return
    let timer: ReturnType<typeof setTimeout>
    function update() {
      clearTimeout(timer)
      if (deadline == null) return
      tick(n => n + 1)
      const left = deadline - Date.now()
      if (left > 0) timer = setTimeout(update, (left - 1) % 1000 + 1)
    }
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') update()
      else clearTimeout(timer)
    })
    if (AppState.currentState === 'active') update()
    return () => { sub.remove(); clearTimeout(timer) }
  }, [deadline])
  return deadline == null ? null : Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
}
