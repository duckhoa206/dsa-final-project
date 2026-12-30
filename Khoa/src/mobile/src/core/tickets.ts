// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Khôi phục và đối chiếu vé trên máy, theo dõi hạn và lượt chờ được cấp vé

import { asError, failure, newId, request, validHold } from './api'
import { dropToken, getToken, putToken, read, write } from './storage'
import { delayUntil, Query, same, Store } from './store'
import { noticeKinds, type CoreError, type Hold, type Notice, type NoticeKind, type Outcome, type OwnedTicket, type Release } from './types'

const key = 'tickets-v1'
const noticeKey = 'notices-v1'
const limit = 20
const unreadable = 'Không đọc được danh sách vé đã lưu trên máy.'
const open = (h: Hold) => h.status === 'WAITING' || h.status === 'HELD'
const secret = (token: unknown): token is string => typeof token === 'string' && /^[a-f0-9]{32}$/.test(token)

function ticketOf({ access_token, ...hold }: Hold, previous?: OwnedTicket, owned = false): OwnedTicket {
  const mine = owned || !!previous?.owned && previous.hold.customer_id === hold.customer_id
  const promoted = !owned && mine && (previous?.promoted || previous?.hold.status === 'WAITING' && hold.status === 'HELD')
  const deadline = hold.status === 'HELD' && hold.remaining_ms != null ? Date.now() + hold.remaining_ms : null
  return { hold, deadline, owned: mine, promoted }
}

// Hai lần đọc cùng một hạn chỉ khác thời gian truyền tin.
function sameTicket(a: OwnedTicket, b: OwnedTicket) {
  if (a.deadline == null || b.deadline == null) return same(a, b)
  return Math.abs(a.deadline - b.deadline) < 100 && a.owned === b.owned && a.promoted === b.promoted &&
    same({ ...a.hold, remaining_ms: 0 }, { ...b.hold, remaining_ms: 0 })
}

export class Tickets {
  list = new Store<OwnedTicket[]>([])
  error = new Store<CoreError | null>(null)
  promotions = new Store<Hold[]>([])
  outcomes = new Store<Outcome[]>([])
  notices = new Store<Notice[]>([])
  private queries = new Map<number, Query<OwnedTicket>>()
  private watching = new Map<number, () => void>()
  private tokens = new Map<number, string>()
  private users = 0
  private active = false
  private writes = Promise.resolve()
  private saving?: OwnedTicket
  storageWarning: CoreError | null = null
  private restoring?: Promise<void>
  private loaded = false

  restore = () => this.restoring ??= this.load()

  private async load() {
    let raw: string | null
    try {
      raw = await read(key)
    } catch {
      // Kho hỏng khác với kho trống: không ghi đè, lần tải sau đọc lại.
      this.restoring = undefined
      this.warn(unreadable)
      return
    }
    this.loaded = true
    await this.loadNotices()
    if (this.storageWarning?.message === unreadable) this.error.set(this.storageWarning = null)
    const created = this.list.get()
    try {
      const saved: unknown = JSON.parse(raw ?? '[]')
      if (!Array.isArray(saved)) return
      const tickets = [...created]
      for (const item of saved) {
        if (!validHold(item?.hold) || tickets.some(t => t.hold.hold_id === item.hold.hold_id)) continue
        const ticket = ticketOf(item.hold, undefined, true)
        ticket.deadline = ticket.deadline !== null && Number.isFinite(item.deadline) ? item.deadline : null
        ticket.promoted = item.promoted === true
        tickets.push(ticket)
      }
      while (tickets.length > limit) this.evict(tickets)
      for (const ticket of tickets) if (!created.includes(ticket)) this.query(ticket.hold.hold_id).replace(ticket)
      this.list.set(tickets)
      this.syncWatches()
      if (created.length) this.save()
    } catch {
      this.warn(unreadable)
    }
  }

  private async loadNotices() {
    try {
      const saved: unknown = JSON.parse(await read(noticeKey) ?? '[]')
      if (Array.isArray(saved)) this.notices.set(saved.filter((item): item is Notice =>
        typeof item?.hold_id === 'number' && typeof item.section_id === 'string' && typeof item.at === 'number' && item.kind in noticeKinds))
    } catch { /* Mất nhật ký thì vé vẫn dùng được. */ }
  }

  private setNotices(notices: Notice[]) {
    this.notices.set(notices)
    write(noticeKey, JSON.stringify(notices)).catch(() => {})
  }

  private note(hold: Hold, kind = hold.status as NoticeKind) {
    if (kind in noticeKinds) this.setNotices([
      { hold_id: hold.hold_id, section_id: hold.section_id, kind, at: Date.now(), seen: false }, ...this.notices.get()].slice(0, limit))
  }

  markSeen = () => {
    const notices = this.notices.get()
    if (notices.some(item => !item.seen)) this.setNotices(notices.map(item => ({ ...item, seen: true })))
  }

  private warn(message?: string) {
    this.storageWarning = failure('STORAGE', message)
    this.error.set(this.storageWarning)
  }

  // Tuần tự hóa các bản ghi khi nhiều vé đổi trạng thái trong cùng một lượt hỏi.
  private save(remove?: number) {
    const data = JSON.stringify(this.withNewTicket())
    if (remove != null) this.tokens.delete(remove)
    this.writes = this.writes.then(async () => {
      if (remove != null) await dropToken(remove).catch(() => this.warn('Không xóa được mã bí mật trên máy.'))
      if (this.loaded) await write(key, data).catch(() => this.warn())
    })
  }

  private withNewTicket() {
    const fresh = this.saving
    const list = this.list.get()
    return fresh ? [fresh, ...list.filter(t => t.hold.hold_id !== fresh.hold.hold_id)] : list
  }

  private evict(tickets: OwnedTicket[]) {
    let i = tickets.length - 1
    while (i >= 0 && open(tickets[i].hold)) i--
    const [removed] = tickets.splice(i, 1)
    const id = removed.hold.hold_id
    this.tokens.delete(id)
    this.writes = this.writes.then(() => dropToken(id)).catch(() => this.warn('Không xóa được mã bí mật trên máy.'))
    return removed
  }

  setActive(active: boolean) {
    this.active = active
    this.queries.forEach(q => q.setActive(active))
  }

  watch = () => {
    this.users++
    this.syncWatches()
    return () => { this.users--; this.syncWatches() }
  }

  private syncWatches(fresh?: number) {
    const ids = new Set(this.users ? this.list.get().map(t => t.hold.hold_id) : [])
    this.watching.forEach((stop, id) => {
      if (!ids.has(id)) { stop(); this.watching.delete(id) }
    })
    for (const id of ids) {
      if (!this.watching.has(id)) this.watching.set(id, this.query(id).watch(id === fresh))
    }
  }

  refresh = async () => {
    await this.restore()
    await Promise.all(this.list.get().map(t => this.query(t.hold.hold_id).refresh()))
    await this.writes
  }

  query(id: number): Query<OwnedTicket> {
    const existing = this.queries.get(id)
    if (existing) return existing
    const query: Query<OwnedTicket> = new Query<OwnedTicket>(async signal => {
      if (!Number.isSafeInteger(id) || id <= 0) throw failure('INVALID_INPUT')
      const hold = await request<Hold>('/holds/' + id, { signal })
      if (!validHold(hold) || hold.hold_id !== id) throw failure('INVALID_RESPONSE')
      return ticketOf(hold, query.state.get().data ?? undefined)
    }, ticket => ticket && !open(ticket.hold) ? null : delayUntil(ticket?.deadline, 3000), sameTicket)
    query.state.subscribe(() => this.reconcile(id, query))
    query.setActive(this.active)
    this.queries.set(id, query)
    return query
  }

  private reconcile(id: number, query: Query<OwnedTicket>) {
    const tickets = this.list.get()
    const old = tickets.find(t => t.hold.hold_id === id)
    if (!old) return
    const { data, error } = query.state.get()
    if (error?.code === 'HOLD_NOT_FOUND' || data && !data.owned) {
      this.list.set(tickets.filter(t => t !== old))
      if (this.notices.get().some(item => item.hold_id === id)) this.setNotices(this.notices.get().filter(item => item.hold_id !== id))
      this.syncWatches()
      this.save(id)
    } else if (data && old !== data) {
      this.list.set(tickets.map(t => t === old ? data : t))
      if (old.hold.status !== data.hold.status) {
        const waited = old.hold.status === 'WAITING'
        this.note(data.hold, !waited ? undefined : data.hold.status === 'HELD' ? 'PROMOTED' : data.hold.status === 'CANCELLED' ? 'LEFT' : undefined)
        if (waited && data.hold.status === 'HELD') {
          this.promotions.set([...this.promotions.get(), data.hold])
        }
        // Gồm cả vé hết hạn lúc app đang ở nền hoặc đã đóng.
        if (!open(data.hold)) this.outcomes.set([...this.outcomes.get(), { hold: data.hold, waited: waited && data.hold.status === 'CANCELLED' }])
        this.save(open(data.hold) ? undefined : id)
      }
    }
    if (!data?.owned || !open(data.hold)) {
      const pending = this.promotions.get()
      if (pending.some(h => h.hold_id === id)) this.promotions.set(pending.filter(h => h.hold_id !== id))
    }
    const issue = this.list.get().map(t => this.query(t.hold.hold_id).state.get().error).find(Boolean)
    this.error.set(issue ?? this.storageWarning)
  }

  dismissOutcome = () => this.outcomes.set(this.outcomes.get().slice(1))
  dismiss = () => this.promotions.set(this.promotions.get().slice(1))

  async create(path: '/holds' | '/waitlist', section_id: string) {
    await this.restore()
    if (this.list.get().filter(t => open(t.hold)).length >= limit) throw failure('LIMIT')
    const customer_id = 'app-' + newId()
    let hold: Hold
    try {
      hold = await request<Hold>(path, { post: { section_id, customer_id } })
      if (!validHold(hold) || hold.customer_id !== customer_id || !secret(hold.access_token)) throw failure('UNCERTAIN')
    } catch (cause) {
      if (asError(cause).code !== 'UNCERTAIN') throw cause
      throw failure('UNCERTAIN', 'Chưa rõ kết quả. Mã bí mật chỉ cấp một lần nên không thể khôi phục lượt này. Ứng dụng không tự gửi lại.')
    }

    const ticket = ticketOf(hold, undefined, true)
    const id = hold.hold_id
    const query = this.query(id)
    query.stop()
    await this.writes
    this.tokens.set(id, hold.access_token)
    try {
      await putToken(id, hold.access_token)
    } catch {
      this.warn('Không lưu được mã bí mật. Chỉ có thể xác nhận hoặc hủy vé trong phiên này.')
    }
    // Cập nhật từ các vé khác trong lúc chờ SQLite cũng phải giữ vé mới.
    this.saving = ticket
    if (this.withNewTicket().length > limit) {
      const kept = [...this.list.get()]
      const removed = this.evict(kept)
      this.list.set(kept)
      this.query(removed.hold.hold_id).replace({ ...removed, owned: false })
    }
    this.save()
    await this.writes
    this.list.set(this.withNewTicket())
    this.saving = undefined
    this.note(ticket.hold)
    query.replace(ticket)
    this.syncWatches(id)
    return ticket.hold
  }

  async change(action: 'confirm', id: number, token?: string): Promise<Hold>
  async change(action: 'cancel', id: number, token?: string): Promise<Release>
  async change(action: 'confirm' | 'cancel', id: number, token?: string): Promise<Hold | Release> {
    await this.restore()
    if (!Number.isSafeInteger(id) || id <= 0) throw failure('INVALID_INPUT')
    const query = this.query(id)
    const previous = query.state.get().data ?? undefined
    if (!token && previous?.owned) {
      token = this.tokens.get(id) ?? await getToken(id).catch(() => null) ?? undefined
      if (!secret(token) && previous.hold.requires_token) throw failure('STORAGE', 'Không đọc được mã bí mật của vé này.')
    }
    query.stop()
    try {
      const result = await request<Hold | Release>('/holds/' + id + '/' + action, { post: true, token })
      const hold = 'hold' in result ? result.hold : result
      if (!validHold(hold) || hold.hold_id !== id || (action === 'cancel') !== ('hold' in result) ||
          hold.status !== (action === 'cancel' ? 'CANCELLED' : 'CONFIRMED')) throw failure('UNCERTAIN')
      query.replace(ticketOf(hold, previous))
      if ('promoted' in result && validHold(result.promoted)) {
        const next = result.promoted.hold_id
        this.outcomes.set(this.outcomes.get().map(item => item.hold.hold_id === id ? { ...item, promoted: next } : item))
        const promoted = this.queries.get(result.promoted.hold_id)
        if (promoted) promoted.replace(ticketOf(result.promoted, promoted.state.get().data ?? undefined))
      }
      await this.writes
      return result
    } catch (cause) {
      const error = asError(cause)
      if (error.code === 'HOLD_NOT_FOUND') query.replace(null, error)
      else {
        query.stop()
        await query.refresh()
      }
      await this.writes
      const { data, error: lookupError } = query.state.get()
      if (error.code === 'UNCERTAIN' && !lookupError && data &&
          (!previous || previous.hold.customer_id === data.hold.customer_id)) {
        const hold = data.hold
        if (action === 'confirm' && hold.status === 'CONFIRMED') return hold
        // GET chỉ cho biết vé đã hủy. Lượt được cấp thay phải tra riêng.
        if (action === 'cancel' && hold.status === 'CANCELLED') {
          for (const { hold: other } of this.list.get()) {
            if (other.status === 'WAITING' && other.section_id === hold.section_id) {
              void this.query(other.hold_id).refresh()
            }
          }
          return { hold, freed_section_id: hold.expires_at === null ? null : hold.section_id, promoted: null }
        }
        if (hold.status === 'EXPIRED') throw failure('HOLD_EXPIRED')
      }
      throw error
    }
  }
}
