// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Dựng từng màn hình bằng mã dành cho iOS và đi luồng giữ vé với máy chủ giả lập

import { act, fireEvent, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { AppState } from 'react-native'
import type { Hold } from '@/core'
import seats from '../../frontend/src/assets/demo-seats.json'
import geometry from '../../frontend/src/assets/stadium-sections.json'

// Bước khởi tạo này gọi mã gốc của iOS, Node không có.
jest.mock('../node_modules/react-native-reanimated/src/initializers', () => ({ initializeReanimatedModule() {} }))
jest.mock('expo-constants', () => {
  const actual = jest.requireActual('expo-constants')
  const Constants = Object.create(actual.default, { expoConfig: { value: { ...actual.default.expoConfig, hostUri: '192.168.0.5:8081' } } })
  return { ...actual, __esModule: true, default: Constants }
})
jest.mock('expo-sqlite/kv-store', () => {
  const data = new Map<string, string>()
  const store = { getItem: async (key: string) => data.get(key) ?? null, setItem: async (key: string, value: string) => { data.set(key, value) } }
  return { __esModule: true, default: store, ...store }
})
jest.mock('expo-secure-store', () => ({ getItemAsync: async () => 'a'.repeat(32), setItemAsync: async () => {}, deleteItemAsync: async () => {} }))


const offers = seats.map((seat, index) => ({ id: String(index), ...seat }))
const match = {
  number: 104, stage: 'Chung kết', date: '2026-07-19', home: 'Tây Ban Nha', away: 'Argentina',
  score: '1–0 (hiệp phụ)', stadium: 'New York New Jersey Stadium',
}
let holds: Hold[] = []
let down = false

function server(path: string, body: { section_id?: string; customer_id?: string } | null): [number, unknown] {
  const active = (id: string) => holds.filter(hold => hold.section_id === id && ['HELD', 'CONFIRMED'].includes(hold.status)).length
  const sections = seats.map(seat => {
    const capacity = 'capacity' in seat ? seat.capacity! : 1
    return { section_id: seat.sectionId, capacity, available: capacity - active(seat.sectionId), held: 0, confirmed: 0, waiting: 0 }
  })
  const enveloped = (value: unknown, status = 200): [number, unknown] => [status, { ok: true, code: 'OK', value }]
  if (path === '/catalog/stadiums/metlife') return [200, { geometry, offers }]
  if (path === '/catalog/matches') return [200, [match]]
  if (path === '/sections') return enveloped({ current_minute: 0, sections })
  if (path === '/overview') return enveloped({
    current_minute: 0, sections, next_expiring: null, recent: holds,
    totals: { capacity: 30, available: 30, held: 0, confirmed: 0, waiting: 0, cancelled: 0, expired: 0 },
  })
  if (path === '/advisor') return enveloped({ mode: 'local', answer: 'Còn 30 chỗ.', sections: [], fallback: null, gemini_note: null })
  if (path === '/holds' || path === '/waitlist') {
    const waiting = path === '/waitlist'
    if (!waiting && active(body!.section_id!)) return [409, { ok: false, code: 'SECTION_FULL', value: null }]
    const hold = {
      hold_id: holds.length + 1, section_id: body!.section_id!, customer_id: body!.customer_id!, created_at: 0,
      expires_at: waiting ? null : 5, ...(waiting ? {} : { remaining_ms: 300_000 }), status: waiting ? 'WAITING' : 'HELD', requires_token: true,
    }
    holds.push(hold)
    return enveloped({ ...hold, access_token: 'a'.repeat(32) }, 201)
  }
  const [, id, action] = path.match(/^\/holds\/(\d+)(?:\/(\w+))?$/) ?? []
  const hold = holds.find(item => item.hold_id === Number(id))
  if (!hold) return [404, { ok: false, code: 'HOLD_NOT_FOUND', value: null }]
  if (action === 'confirm') { hold.status = 'CONFIRMED'; delete hold.remaining_ms }
  return enveloped({ ...hold })
}

const settle = () => act(async () => { await jest.advanceTimersByTimeAsync(700) })
async function press(name: string) {
  await fireEvent.press(screen.getByRole('button', { name }))
  await settle()
}
async function open(initialUrl: string) {
  await renderRouter('./src/app', { initialUrl })
  // renderRouter đặt lại đồng hồ giả về 0, còn đồng hồ thật thì không.
  await act(async () => { await jest.advanceTimersByTimeAsync(clock += 3000) })
  await settle()
}

let problems: jest.SpyInstance[]
let clock = 0
beforeEach(() => {
  jest.useFakeTimers()
  AppState.currentState = 'active'
  holds = []
  down = false
  problems = [jest.spyOn(console, 'error'), jest.spyOn(console, 'warn')]
  globalThis.fetch = jest.fn(async (url: unknown, init?: RequestInit) => {
    if (down) throw new TypeError('Network request failed')
    const [status, value] = server(String(url).split('/api')[1]!, init?.body ? JSON.parse(String(init.body)) : null)
    return { ok: status < 400, status, json: async () => value } as Response
  })
})
afterEach(() => {
  // Cảnh báo sẽ hiện thành thông báo vàng trên điện thoại nên coi như lỗi.
  for (const problem of problems) { expect(problem.mock.calls.map(call => String(call[0]))).toEqual([]); problem.mockRestore() }
  jest.useRealTimers()
})

test.each([
  ['/', 'Tây Ban Nha – Argentina'],
  ['/booking', 'Phân khu 225A'],
  ['/tickets', 'Bạn chưa giữ vé nào'],
  ['/matches', 'Chủ nhật, 19/7'],
  ['/advisor', 'Bạn cần hỏi gì về vé?'],
  ['/settings', 'Đang kết nối với máy chủ vé'],
  ['/ticket/9999', 'Không có vé mang mã 9999'],
  ['/section/khong-co', 'Không có khu này'],
])('mở được %s', async (url, text) => {
  await open(url)
  expect(screen.getAllByText(text).length).toBeGreaterThan(0)
})

test('giữ rồi xác nhận vé ngay trên màn chi tiết khu', async () => {
  await open('/section/A')
  await press('Giữ vé')
  expect(screen.getByText('Đã giữ vé cho bạn')).toBeOnTheScreen()
  expect(screen.getByText(/^0[45]:\d\d$/)).toBeOnTheScreen()
  await press('Xác nhận vé')
  expect(holds[0]!.status).toBe('CONFIRMED')
  expect(screen.getByText('Đã xác nhận')).toBeOnTheScreen()
  expect(screen.queryByRole('button', { name: 'Hủy giữ vé' })).toBeNull()
})

test('chạm đúp vào Giữ vé chỉ tạo một lượt và không xếp hàng thêm', async () => {
  await open('/section/B')
  await fireEvent.press(screen.getByRole('button', { name: 'Giữ vé' }))
  await act(async () => { await jest.advanceTimersByTimeAsync(150) })
  for (const name of ['Giữ vé', 'Đăng ký chờ', 'Xác nhận vé']) {
    const button = screen.queryByRole('button', { name })
    if (button) await fireEvent.press(button)
  }
  await settle()
  expect(holds.map(hold => hold.status)).toEqual(['HELD'])
})

test('khu đầy thì xếp hàng chờ', async () => {
  holds.push({ hold_id: 1, section_id: 'A', customer_id: 'khac', created_at: 0, expires_at: 5, status: 'HELD' })
  await open('/section/A')
  expect(screen.getByText('Khu này đã hết vé')).toBeOnTheScreen()
  await press('Đăng ký chờ')
  expect(screen.getByText('Bạn đã vào hàng chờ')).toBeOnTheScreen()
})

test('máy chủ tắt thì báo lỗi và bấm thử lại để tải tiếp', async () => {
  down = true
  await open('/booking')
  expect(screen.getAllByText(/^Không kết nối được máy chủ/).length).toBeGreaterThan(0)
  down = false
  // Trang chủ vẫn được dựng phía sau nên có nhiều nút cùng tên.
  for (const button of screen.getAllByRole('button', { name: 'Thử lại' })) {
    await fireEvent.press(button)
    await settle()
  }
  expect(screen.getAllByText('Phân khu 225A').length).toBeGreaterThan(0)
})

test('bấm hủy lần hai không rơi sang vé khác vừa thế chỗ trên Trang chủ', async () => {
  await open('/section/A')
  await press('Giữ vé')
  await act(async () => { router.replace('/section/B') })
  await settle()
  await press('Giữ vé')
  await act(async () => { router.dismissTo('/') })
  await settle()
  // Trang chủ là màn đầu tiên trong cây nên nút của nó đứng đầu.
  await fireEvent.press(screen.getAllByRole('button', { name: 'Hủy giữ vé' })[0]!)
  await settle()
  expect(screen.getByRole('button', { name: 'Bấm lần nữa để hủy vé' })).toBeOnTheScreen()
  // Vé mới nhất hết hạn đúng lúc này, vé còn lại lên thay cùng vị trí.
  holds[1]!.status = 'EXPIRED'
  await act(async () => { await jest.advanceTimersByTimeAsync(3200) })
  expect(screen.queryByRole('button', { name: 'Bấm lần nữa để hủy vé' })).toBeNull()
  expect(holds[0]!.status).toBe('HELD')
})

test('vé theo khu không hiện hàng và ghế khi chưa biết sức chứa', async () => {
  holds.push({ hold_id: 7, section_id: 'DEMO-124', customer_id: 'khac', created_at: 0, expires_at: 5, status: 'CONFIRMED' })
  const real = globalThis.fetch
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (String(url).endsWith('/sections')) throw new TypeError('Network request failed')
    return real(url, init)
  }) as typeof fetch
  await open('/ticket/7')
  expect(screen.getByLabelText('Phân khu 124')).toBeOnTheScreen()
  expect(screen.queryByLabelText(/^Ghế/)).toBeNull()
})
