// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Kiểm thử hook iOS với đồng hồ, máy chủ, SQLite và Keychain giả lập

import { act, renderHook } from '@testing-library/react-native'
import { AppState, type AppStateStatus } from 'react-native'
import storage from 'expo-sqlite/kv-store'
import * as secure from 'expo-secure-store'
import {
  CoreProvider, formatPrice, useAdvisor, useConnection, useCountdown, useInventory, useMatches,
  useMyTickets, useOverview, usePromotion, useStadium, useTicket, useTicketActions, type Hold,
} from '@/core'
import { apiRoot, request, serverUrl } from '@/core/api'

jest.mock('expo-constants', () => ({ expoConfig: { hostUri: '192.168.0.5:8081' } }))
jest.mock('expo-sqlite/kv-store', () => ({ getItem: jest.fn(), setItem: jest.fn() }))
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn(), deleteItemAsync: jest.fn() }))

const db = new Map<string, string>()
const keys = new Map<string, string>()
const token = 'a'.repeat(32)
const wrapper = CoreProvider
const fetchMock = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>()
const json = (body: unknown, ok = true) => ({ ok, json: async () => body }) as Response
const ok = (value: unknown) => json({ ok: true, code: 'OK', value })
const fail = (code: string) => json({ ok: false, code, value: null }, false)
const sections = (available = 1) => ({ current_minute: 0, sections: [{ section_id: 'A', capacity: 1, available }] })
function ticket(id = 1, status = 'HELD', customer = 'app-khoa'): Hold {
  return { hold_id: id, section_id: 'A', customer_id: customer, status, created_at: 0,
    expires_at: status === 'WAITING' ? null : 5, requires_token: true }
}

function seed(...holds: Hold[]) {
  db.set('tickets-v1', JSON.stringify(holds.map(hold => ({ hold }))))
  holds.forEach(h => keys.set('ticket.' + h.hold_id, token))
}

function paths() {
  return fetchMock.mock.calls.map(([url]) => String(url).slice(serverUrl.length + 4))
}

const listeners = new Set<(state: AppStateStatus) => void>()
const background = (state: AppStateStatus) => act(async () => {
  AppState.currentState = state
  listeners.forEach(listener => listener(state))
})
const advance = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms) })

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  db.clear()
  keys.clear()
  listeners.clear()
  jest.mocked(storage.getItem).mockImplementation(async key => db.get(key) ?? null)
  jest.mocked(storage.setItem).mockImplementation(async (key, value) => { db.set(key, String(value)) })
  jest.mocked(secure.getItemAsync).mockImplementation(async key => keys.get(key) ?? null)
  jest.mocked(secure.setItemAsync).mockImplementation(async (key, value) => { keys.set(key, value) })
  jest.mocked(secure.deleteItemAsync).mockImplementation(async key => { keys.delete(key) })
  AppState.currentState = 'active'
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, cb) => {
    listeners.add(cb)
    return { remove: () => { listeners.delete(cb) } }
  })
  globalThis.fetch = fetchMock.mockReset().mockImplementation(async (url, init) => {
    if (String(url).endsWith('/sections')) return ok(sections())
    if (init?.method === 'GET') return ok(ticket(Number(String(url).split('/').at(-1))))
    const { customer_id } = JSON.parse(String(init?.body))
    return ok({ ...ticket(1, String(url).endsWith('/waitlist') ? 'WAITING' : 'HELD', customer_id), access_token: token })
  })
})

afterEach(() => {
  jest.restoreAllMocks()
  jest.useRealTimers()
})

test('ưu tiên địa chỉ cấu hình, cùng nguồn web, Metro và đường hầm', () => {
  expect(apiRoot('https://example.com/api/', 'web', 'metro')).toBe('https://example.com')
  expect(apiRoot('', 'http://localhost:8081', 'metro')).toBe('http://localhost:8081')
  expect(apiRoot('', '', '10.0.0.2:8081')).toBe('http://10.0.0.2:8081')
  expect(apiRoot('', '', 'example.exp.direct')).toBe('https://example.exp.direct')
  expect(apiRoot()).toBe('')
  expect(formatPrice(14500)).toBe('$145.00')
})

test('khóa hai màn hình đồng bộ, lưu trước khi trả kết quả, chỉ gửi mã bí mật khi xác nhận', async () => {
  const { result } = await renderHook(() => ({
    a: useTicketActions(), b: useTicketActions(), mine: useMyTickets(),
  }), { wrapper })
  let unlock!: () => void
  const saved = new Promise<void>(resolve => { unlock = resolve })
  jest.mocked(secure.setItemAsync).mockReturnValueOnce(saved)
  let completed = false
  let first!: Promise<Hold | null>
  await act(async () => {
    first = result.current.a.hold('A').then(value => { completed = true; return value })
    expect(await result.current.b.joinWaitlist('A')).toBeNull()
  })
  expect(secure.setItemAsync).toHaveBeenCalledWith('ticket.1', token)
  expect(paths()).toEqual(['/holds'])
  expect(result.current.b.pending).toBe(true)
  expect(completed).toBe(false)
  await act(async () => {
    unlock()
    expect(await first).toMatchObject({ hold_id: 1 })
    expect(db.get('tickets-v1')).toContain('"hold_id":1')
  })
  expect(db.get('tickets-v1')).not.toContain(token)
  const hold = result.current.mine.tickets[0].hold
  expect(hold.customer_id).toMatch(/^app-[\da-f-]{36}$/)
  expect(hold.access_token).toBeUndefined()
  const session = (fetchMock.mock.calls[0][1]?.headers as Record<string, string>)['X-Ticket-Session']
  expect(session).toMatch(/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i)
  fetchMock.mockResolvedValueOnce(ok({ ...hold, status: 'CONFIRMED' }))
  await act(async () => { await result.current.b.confirm(1) })
  expect(fetchMock.mock.calls[2][1]?.headers).toMatchObject({ 'X-Hold-Token': token, 'X-Ticket-Session': session })
  expect(result.current.mine.tickets[0].hold.status).toBe('CONFIRMED')
  expect(secure.deleteItemAsync).toHaveBeenCalledWith('ticket.1')
})

test.each([
  null, { ok: true, code: 'OK' }, { ok: true, code: 'OK', value: null },
  { ok: true, code: 'BAD', value: sections() }, { ok: false, code: 'HOLD_NOT_FOUND', value: null },
  { ok: 'true', code: 'OK', value: sections() },
])('từ chối vỏ phản hồi sai %j', async body => {
  fetchMock.mockResolvedValueOnce(json(body))
  await expect(request('/sections')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
})

test.each(['hold', 'joinWaitlist'] as const)('mất phản hồi %s chỉ tải lại sức chứa', async action => {
  fetchMock.mockRejectedValueOnce(new Error())
  const { result } = await renderHook(useTicketActions, { wrapper })
  await act(async () => { expect(await result.current[action]('A')).toBeNull() })
  expect(result.current.error).toMatchObject({ code: 'UNCERTAIN', message: expect.stringContaining('chỉ cấp một lần') })
  expect(paths()).toEqual([action === 'hold' ? '/holds' : '/waitlist', '/sections'])
  expect(db.has('tickets-v1')).toBe(false)
})

test.each(['confirm', 'cancel'] as const)('mất phản hồi %s phải đọc lại đúng vé', async action => {
  seed(ticket())
  const { result } = await renderHook(() => ({ action: useTicketActions(), mine: useMyTickets() }), { wrapper })
  const status = action === 'confirm' ? 'CONFIRMED' : 'CANCELLED'
  fetchMock.mockClear().mockResolvedValueOnce(fail('BACKEND_UNAVAILABLE')).mockResolvedValueOnce(ok(ticket(1, status)))
  await act(async () => {
    const value = await result.current.action[action](1)
    expect(value).toEqual(action === 'confirm' ? ticket(1, status) : {
      hold: ticket(1, status), freed_section_id: 'A', promoted: null,
    })
  })
  expect(paths()).toEqual(['/holds/1/' + action, '/holds/1', '/sections'])
  expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1)
  expect(result.current.mine.tickets[0].hold.status).toBe(status)
  expect(result.current.action.error).toBeNull()
})

test('hết 8 giây hủy yêu cầu ghi, không kết luận khi lần tra lại cũng mất mạng', async () => {
  seed(ticket())
  const { result } = await renderHook(useTicketActions, { wrapper })
  fetchMock.mockImplementationOnce((_, options) => new Promise((_, reject) => {
    options?.signal?.addEventListener('abort', () => reject(new Error()))
  })).mockRejectedValueOnce(new Error())
  await act(async () => { void result.current.confirm(1) })
  await advance(7999)
  expect(result.current.pending).toBe(true)
  await advance(1)
  expect(result.current.error?.code).toBe('UNCERTAIN')
  expect(paths()).toEqual(['/holds/1/confirm', '/holds/1', '/sections'])
  expect(keys.size).toBe(1)
})

test.each(['SECTION_HAS_SPACE', 'SECTION_FULL'])('%s cập nhật sức chứa để đổi nút', async code => {
  const free = code === 'SECTION_HAS_SPACE' ? 1 : 0
  fetchMock.mockResolvedValueOnce(ok(sections(1 - free))).mockResolvedValueOnce(fail(code)).mockResolvedValueOnce(ok(sections(free)))
  const { result } = await renderHook(() => ({ inv: useInventory(), actions: useTicketActions() }), { wrapper })
  expect(result.current.inv.data?.sections[0].available).toBe(1 - free)
  await act(async () => {
    const a = result.current.actions
    await (free ? a.joinWaitlist('A') : a.hold('A'))
  })
  expect(result.current.actions.error?.code).toBe(code)
  expect(result.current.inv.data?.sections[0].available).toBe(free)
})

test('hết hạn lúc xác nhận phải đọc lại, không tự đổi trạng thái', async () => {
  seed(ticket())
  fetchMock.mockResolvedValueOnce(ok(ticket())).mockResolvedValueOnce(fail('HOLD_EXPIRED'))
    .mockResolvedValueOnce(ok(ticket(1, 'EXPIRED')))
  const { result } = await renderHook(() => ({ a: useTicketActions(), view: useTicket('1') }), { wrapper })
  await act(async () => { expect(await result.current.a.confirm(1)).toBeNull() })
  expect(result.current.a.error?.code).toBe('HOLD_EXPIRED')
  expect(paths()).toEqual(['/holds/1', '/holds/1/confirm', '/holds/1', '/sections'])
  expect(result.current.view.ticket?.hold.status).toBe('EXPIRED')
  expect(keys.size).toBe(0)
})

test('lỗi Keychain vẫn xác nhận được trong phiên, không ghi mã vào SQLite', async () => {
  jest.mocked(secure.setItemAsync).mockRejectedValueOnce(new Error())
  const { result } = await renderHook(() => ({ a: useTicketActions(), mine: useMyTickets() }), { wrapper })
  await act(async () => { await result.current.a.hold('A') })
  expect(result.current.a.error?.code).toBe('STORAGE')
  expect(result.current.mine.error?.message).toContain('phiên này')
  expect(db.get('tickets-v1')).not.toContain(token)
  fetchMock.mockResolvedValueOnce(ok({ ...result.current.mine.tickets[0].hold, status: 'CONFIRMED' }))
  await act(async () => { expect(await result.current.a.confirm(1)).toMatchObject({ status: 'CONFIRMED' }) })
  expect(fetchMock.mock.calls[2][1]?.headers).toMatchObject({ 'X-Hold-Token': token })
})

test('bỏ qua JSON hỏng và lọc riêng các phần tử hỏng', async () => {
  db.set('tickets-v1', '{')
  const view = await renderHook(useMyTickets, { wrapper })
  expect(view.result.current.ready).toBe(true)
  expect(view.result.current.tickets).toEqual([])
  await view.unmount()
  db.set('tickets-v1', JSON.stringify([null, { hold: {} }, { hold: ticket() }, { hold: ticket(2, '???') }]))
  fetchMock.mockRejectedValueOnce(new Error())
  const { result } = await renderHook(useMyTickets, { wrapper })
  expect(result.current.tickets.map(t => t.hold.hold_id)).toEqual([1])
  expect(result.current.error?.code).toBe('NETWORK')
})

test.each(['HOLD_NOT_FOUND', 'OTHER'])('giữ vé khi mất mạng, chỉ quên khi có bằng chứng %s', async code => {
  seed(ticket())
  fetchMock.mockRejectedValueOnce(new Error()).mockResolvedValueOnce(code === 'OTHER'
    ? ok(ticket(1, 'HELD', 'khach-moi')) : fail(code))
  const { result } = await renderHook(() => ({ mine: useMyTickets(), view: useTicket(1) }), { wrapper })
  expect(result.current.mine.tickets).toHaveLength(1)
  expect(result.current.view.ticket?.owned).toBe(true)
  expect(keys.size).toBe(1)
  await advance(3000)
  expect(result.current.mine.tickets).toEqual([])
  expect(result.current.view.missing).toBe(code !== 'OTHER')
  if (code === 'OTHER') expect(result.current.view.ticket?.owned).toBe(false)
  expect(keys.size).toBe(0)
  expect(db.get('tickets-v1')).toBe('[]')
})

test('bỏ vé đóng cũ nhất, giữ cả vé mở lâu hơn và chặn lượt mở thứ 21', async () => {
  const old = Array.from({ length: 20 }, (_, i) => ticket(21 - i, i === 17 ? 'CONFIRMED' : i === 1 ? 'EXPIRED' : 'WAITING'))
  seed(...old)
  const { result } = await renderHook(useTicketActions, { wrapper })
  await act(async () => { await result.current.hold('A') })
  const list = JSON.parse(db.get('tickets-v1')!) as { hold: Hold }[]
  expect(list.map(t => t.hold.hold_id)).toEqual([1, ...old.filter(h => h.hold_id !== 4).map(h => h.hold_id)])
  expect(keys.has('ticket.4')).toBe(false)
  expect(keys.has('ticket.2')).toBe(true)
  expect(keys.has('ticket.20')).toBe(true)
  fetchMock.mockImplementationOnce(async (_, init) =>
    ok({ ...ticket(22, 'HELD', JSON.parse(String(init?.body)).customer_id), access_token: token }))
  await act(async () => { await result.current.hold('B') })
  expect(keys.has('ticket.20')).toBe(false)
  const saved = JSON.parse(db.get('tickets-v1')!) as { hold: Hold }[]
  expect(saved).toHaveLength(20)
  expect(saved[0].hold.customer_id).not.toBe(saved[1].hold.customer_id)
  await act(async () => { expect(await result.current.joinWaitlist('A')).toBeNull() })
  expect(result.current.error?.code).toBe('LIMIT')
  expect(paths()).not.toContain('/waitlist')
})

test('khôi phục lượt chờ, báo một lần cả khi nhiều nơi theo dõi và mở lại app', async () => {
  seed(ticket(1, 'WAITING'))
  const render = () => renderHook(() => ({ mine: useMyTickets(), promotion: usePromotion(), view: useTicket(1) }), { wrapper })
  const { result, unmount } = await render()
  expect(paths()).toEqual(['/holds/1'])
  expect(result.current.promotion.hold?.hold_id).toBe(1)
  expect(result.current.mine.tickets[0].promoted).toBe(true)
  await act(async () => result.current.promotion.dismiss())
  await advance(3000)
  expect(result.current.promotion.hold).toBeNull()
  await unmount()
  const next = await render()
  expect(next.result.current.promotion.hold).toBeNull()
  expect(next.result.current.mine.tickets[0].promoted).toBe(true)
})

test('đếm ngược về 0, máy chủ vẫn giữ thì cập nhật hạn rồi mới nhận hết hạn', async () => {
  fetchMock.mockResolvedValueOnce(ok({ ...ticket(), remaining_ms: 1100 }))
    .mockResolvedValueOnce(ok({ ...ticket(), remaining_ms: 300 }))
    .mockResolvedValueOnce(ok(ticket(1, 'EXPIRED')))
  const { result } = await renderHook(() => {
    const { ticket } = useTicket(1)
    return { ticket, left: useCountdown(ticket?.deadline) }
  }, { wrapper })
  expect(result.current.left).toBe(2)
  expect(result.current.ticket?.deadline).toBe(Date.now() + 1100)
  await advance(1100)
  expect(result.current.left).toBe(0)
  expect(result.current.ticket?.hold.status).toBe('HELD')
  expect(paths()).toHaveLength(1)
  await advance(150)
  expect(result.current.left).toBe(1)
  await advance(450)
  expect(result.current.ticket?.hold.status).toBe('EXPIRED')
  expect(result.current.left).toBeNull()
})

test('chỉ hỏi khi có người xem, vào nền dừng và quay lại tải ngay dù đồng hồ nhảy', async () => {
  seed(ticket())
  const summary = { current_minute: 1, sections: [], totals: {}, recent: [], next_expiring: null }
  fetchMock.mockImplementation(async url => ok(String(url).endsWith('/sections') ? sections()
    : String(url).endsWith('/overview') ? summary : { ...ticket(), remaining_ms: 10000 }))
  const { result, unmount } = await renderHook(() => ({
    inv: useInventory(), more: useInventory(), overview: useOverview(), mine: useMyTickets(), view: useTicket(1),
  }), { wrapper })
  const first = result.current
  expect(paths().sort()).toEqual(['/holds/1', '/overview', '/sections'])
  fetchMock.mockClear()
  await advance(3000)
  expect(paths()).toEqual(['/holds/1'])
  await advance(2000)
  expect(paths().sort()).toEqual(['/holds/1', '/overview', '/sections'])
  expect(result.current.inv.data).toBe(first.inv.data)
  expect(result.current.overview.data).toBe(first.overview.data)
  await background('background')
  fetchMock.mockClear()
  jest.setSystemTime(Date.now() + 60000)
  await advance(30000)
  expect(paths()).toEqual([])
  await background('active')
  expect(paths().sort()).toEqual(['/holds/1', '/overview', '/sections'])
  expect(result.current.view.ticket?.deadline).toBe(Date.now() + 10000)
  await unmount()
  fetchMock.mockClear()
  await advance(30000)
  expect(paths()).toEqual([])
})

test('không chồng yêu cầu, bỏ phản hồi trễ, giữ dữ liệu khi mất mạng', async () => {
  let reply!: (value: Response) => void
  fetchMock.mockImplementationOnce(() => new Promise(resolve => { reply = resolve }))
  const { result } = await renderHook(() => ({ inv: useInventory(), conn: useConnection() }), { wrapper })
  expect(result.current.inv.loading).toBe(true)
  expect(result.current.conn.state).toBe('checking')
  await act(async () => { void result.current.inv.refresh(); void result.current.conn.check() })
  expect(paths()).toHaveLength(1)
  await background('inactive')
  expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true)
  await background('active')
  expect(result.current.conn.state).toBe('online')
  await act(async () => reply(ok(sections(0))))
  const before = result.current.inv.data
  expect(before).toEqual(sections(1))
  fetchMock.mockRejectedValueOnce(new Error())
  await advance(5000)
  expect(result.current.conn.state).toBe('offline')
  expect(result.current.inv.data).toBe(before)
  expect(result.current.inv.error?.code).toBe('NETWORK')
})

test('đọc danh mục không có vỏ, thử lại sau lỗi rồi giữ nguyên dữ liệu', async () => {
  const stadium = { geometry: { sections: [], width: 400, height: 200 }, offers: [{ priceCents: 14500 }] }
  fetchMock.mockResolvedValueOnce(json(stadium)).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(json([{ number: 104 }]))
  const { result } = await renderHook(() => ({ stadium: useStadium(), matches: useMatches() }), { wrapper })
  expect(result.current.stadium.data).toEqual(stadium)
  expect(result.current.matches.error?.code).toBe('NETWORK')
  await act(async () => { await result.current.matches.refresh() })
  expect(result.current.matches.data?.[0].number).toBe(104)
  await background('background')
  await background('active')
  await advance(15000)
  expect(paths()).toEqual(['/catalog/stadiums/metlife', '/catalog/matches', '/catalog/matches'])
})

test('trợ lý che thông tin trước khi gửi, dừng, giới hạn lịch sử và tạo đúng một phiếu', async () => {
  const { result } = await renderHook(useAdvisor)
  const answer = ok({ answer: 'Hỗ trợ', sections: [], support_topic: 'refund' })
  let respond!: (value: Response) => void
  fetchMock.mockImplementationOnce(() => new Promise(resolve => { respond = resolve })).mockResolvedValue(answer)
  await act(async () => { void result.current.send('user@example.com 090 123 4567 OTP 1234 ' + 'a'.repeat(310)) })
  const sent = JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).question
  expect(sent).toHaveLength(300)
  expect(sent).toContain('[email ẩn] [số ẩn] [mã ẩn]')
  expect(result.current.messages[0].question).toBe(sent)
  expect(result.current.busy).toBe(true)
  await act(async () => { result.current.stop(); respond(answer) })
  expect(result.current.messages[0].status).toBe('stopped')
  expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true)
  await act(async () => {
    for (let n = 0; n < 21; n++) await result.current.send('Hoàn vé ' + n)
  })
  expect(result.current.messages).toHaveLength(20)
  expect(result.current.messages[0].question).toBe('Hoàn vé 1')
  const last = result.current.messages[19]
  expect(last.status).toBe('done')
  fetchMock.mockResolvedValueOnce(ok({ code: 'HT-01' }))
  await act(async () => {
    await Promise.all([result.current.createSupport(last.id), result.current.createSupport(last.id)])
  })
  expect(paths().filter(p => p === '/support/tickets')).toHaveLength(1)
  expect(result.current.messages[19].ticketCode).toBe('HT-01')
  await act(async () => result.current.clear())
  expect(result.current.messages).toEqual([])
})

test('SQLite ghi chậm thì chưa công bố vé, hạn vẫn tính từ lúc nhận', async () => {
  let finish!: () => void
  const saved = new Promise<void>(resolve => { finish = resolve })
  jest.mocked(storage.setItem).mockImplementation(async (key, value) => {
    if (key === 'tickets-v1') await saved
    db.set(key, String(value))
  })
  fetchMock.mockImplementationOnce(async (_, init) => ok({
    ...ticket(3, 'HELD', JSON.parse(String(init?.body)).customer_id), access_token: token, remaining_ms: 9000,
  }))
  const { result } = await renderHook(() => ({ a: useTicketActions(), mine: useMyTickets() }), { wrapper })
  const receivedAt = Date.now()
  await act(async () => { void result.current.a.hold('A') })
  await advance(1200)
  expect(result.current.a.pending).toBe(true)
  expect(result.current.mine.tickets).toEqual([])
  await act(async () => finish())
  expect(result.current.mine.tickets[0].deadline).toBe(receivedAt + 9000)
  expect(result.current.a.pending).toBe(false)
})

test('hủy và cấp lại ngay trong cùng phản hồi, bỏ qua lần tra cũ về muộn', async () => {
  seed(ticket(2, 'WAITING'), ticket())
  let release!: (value: Response) => void
  fetchMock.mockImplementationOnce(() => new Promise(resolve => { release = resolve }))
    .mockResolvedValueOnce(ok(ticket()))
    .mockResolvedValueOnce(ok({ hold: ticket(1, 'CANCELLED'), freed_section_id: 'A', promoted: ticket(2) }))
  const { result } = await renderHook(() => ({
    a: useTicketActions(), mine: useMyTickets(), promotion: usePromotion(),
  }), { wrapper })
  await act(async () => { await result.current.a.cancel(1) })
  expect(result.current.promotion.hold?.hold_id).toBe(2)
  await act(async () => release(ok(ticket(2, 'WAITING'))))
  expect(result.current.mine.tickets.map(t => t.hold.status)).toEqual(['HELD', 'CANCELLED'])
  expect(keys.has('ticket.2')).toBe(true)
  expect(keys.has('ticket.1')).toBe(false)
})

test('giữ nguyên danh sách khi thời gian còn lại giảm đúng bằng thời gian đã trôi', async () => {
  seed(ticket())
  fetchMock.mockResolvedValueOnce(ok({ ...ticket(), remaining_ms: 10000 }))
    .mockResolvedValueOnce(ok({ ...ticket(), remaining_ms: 7000 }))
  const { result } = await renderHook(useMyTickets, { wrapper })
  const saved = result.current.tickets
  await advance(3000)
  expect(paths()).toHaveLength(2)
  expect(result.current.tickets).toBe(saved)
})

test('hết 8 giây trả lỗi đọc dù hàm đọc JSON còn treo', async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, json: () => new Promise(() => {}) } as Response)
  const { result } = await renderHook(useInventory, { wrapper })
  await advance(8000)
  expect(result.current.error?.code).toBe('NETWORK')
  expect(result.current.loading).toBe(false)
  expect(fetchMock.mock.calls[0][1]?.signal?.aborted).toBe(true)
})

test('đọc kho lỗi một lần thì không ghi đè, lần sau khôi phục đủ vé cũ và mới', async () => {
  seed(ticket(100, 'CONFIRMED'))
  jest.mocked(storage.getItem).mockImplementationOnce(async () => { throw new Error('khóa') })
  const { result } = await renderHook(() => ({ mine: useMyTickets(), actions: useTicketActions() }), { wrapper })
  await advance(0)
  expect(result.current.mine.error?.code).toBe('STORAGE')
  expect(db.get('tickets-v1')).toContain('"hold_id":100')
  await act(async () => { await result.current.actions.hold('A') })
  expect(result.current.mine.tickets.map(t => t.hold.hold_id).sort()).toEqual([1, 100])
  expect(db.get('tickets-v1')).toContain('"hold_id":100')
  expect(result.current.mine.error).toBeNull()
})
