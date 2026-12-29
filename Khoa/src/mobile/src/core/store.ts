// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Chia sẻ kết quả đọc và hẹn lần tải tiếp theo khi còn màn hình theo dõi

import { useSyncExternalStore } from 'react'
import { asError } from './api'
import type { CoreError } from './types'

export class Store<T> {
  private listeners = new Set<() => void>()
  constructor(private value: T) {}
  get = () => this.value
  set(value: T) {
    if (Object.is(this.value, value)) return
    this.value = value
    this.listeners.forEach(listener => listener())
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
}

export function useStore<T>(store: Store<T>) {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

type Snapshot<T> = { data: T | null; error: CoreError | null; loading: boolean }

export const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

export function delayUntil(deadline: number | null | undefined, period: number) {
  return deadline == null ? period : Math.min(period, Math.max(150, deadline + 150 - Date.now()))
}

export class Query<T> {
  state = new Store<Snapshot<T>>({ data: null, error: null, loading: true })
  private timer?: ReturnType<typeof setTimeout>
  private current?: AbortController
  private running?: Promise<void>
  private users = 0
  private active = false

  constructor(
    private load: (signal: AbortSignal) => Promise<T>,
    private delay?: (data: T | null) => number | null,
    private equal: (a: T, b: T) => boolean = same,
  ) {}

  get watched() { return this.users > 0 }

  watch = (fresh = false) => {
    if (++this.users === 1) fresh ? this.schedule() : this.start()
    return () => { if (--this.users === 0) this.stop() }
  }

  setActive(active: boolean) {
    if (this.active === active) return
    this.active = active
    if (active) this.start()
    else this.stop()
  }

  private start() {
    if (this.watched) void this.refresh()
  }

  stop() {
    clearTimeout(this.timer)
    this.current?.abort()
    this.current = undefined
    this.running = undefined
  }

  private schedule() {
    clearTimeout(this.timer)
    if (!this.active || !this.watched || !this.delay) return
    const { data, error } = this.state.get()
    if (error?.code === 'HOLD_NOT_FOUND' || error?.code === 'INVALID_INPUT' || error?.code === 'CONFIG') return
    const ms = this.delay(error ? null : data)
    if (ms != null) this.timer = setTimeout(this.refresh, ms)
  }

  // Lệnh ghi thành công luôn mới hơn mọi lần đọc đã bắt đầu trước đó.
  replace(data: T | null, error: CoreError | null = null) {
    this.stop()
    const old = this.state.get()
    if (old.data && data && this.equal(old.data, data)) data = old.data
    if (old.loading || old.data !== data || !same(old.error, error)) {
      this.state.set({ data, error, loading: false })
    }
    this.schedule()
  }

  refresh = (): Promise<void> => {
    if (!this.active || (!this.delay && this.state.get().data)) return Promise.resolve()
    if (this.running) return this.running
    clearTimeout(this.timer)
    const task = new AbortController()
    this.current = task
    const old = this.state.get()
    if (!old.data && old.error) this.state.set({ ...old, loading: true })
    this.running = this.load(task.signal).then(data => {
      if (task.signal.aborted) return
      this.current = undefined
      this.replace(data)
    }, cause => {
      if (task.signal.aborted) return
      this.current = undefined
      const error = asError(cause)
      this.replace(error.code === 'HOLD_NOT_FOUND' ? null : old.data, error)
    })
    return this.running
  }
}
