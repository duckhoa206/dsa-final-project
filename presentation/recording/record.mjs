/*
 * Tác giả: Phạm Đức Khoa
 * Id: 24149170
 * Lần truy cập cuối: 29/12/2026
 * Nội dung: Khởi chạy demo cô lập, quay A/B/C0, kiểm API và xuất clip cho deck.
 */

import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { constants } from 'node:fs'
import { access, copyFile, mkdir, mkdtemp, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import { Actions, fps, now, openPage, sample, startCapture, until } from './capture.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
const frontend = join(root, 'Khoa/src/frontend')
const backend = join(root, 'src/backend')
const output = join(root, 'presentation/public/clips')
const raw = '/tmp/claude-1000/s/823264062378/scratchpad/raw'
const ffmpeg = process.env.FFMPEG || 'ffmpeg'
const core = join(root, 'build/local/ticket_http')
const python = join(backend, '.venv/bin/python')
const vite = join(frontend, 'node_modules/vite/bin/vite.js')
const host = '127.0.0.1'
const section113 = 'DEMO-113-21'
const captions = {
  C0: [12, 'Tổng quan tình trạng bán vé'],
  A1: [8, 'Lọc lịch thi đấu và chọn trận chung kết'],
  A2: [9, 'Giữ vé khu 124 và nhận mã'],
  A3: [8, 'Xác nhận vé và hoàn tất'],
  A4: [10, 'Tra mã và định vị khu 124 trên sơ đồ'],
  A5: [9, 'Tra mã 999999 không có trong hệ thống'],
  B1: [10, 'Bình đăng ký chờ tại khu 113'],
  B2: [10, 'Hai người chờ và lượt của Dũng sắp hết hạn'],
  B3: [12, 'An bấm hai lần để hủy lượt giữ'],
  B4: [10, 'Bình nhận vé với mã chờ ban đầu'],
  B5: [14, 'Vé của Bình hết hạn và được cấp cho Chi'],
  B6: [8, 'Tra lại mã của An và thấy trạng thái đã hủy'],
}
const args = process.argv.slice(2)
const only = args.length === 2 && args[0] === '--only' && ['A', 'B'].includes(args[1]) ? args[1] : null
if (args.length && !only) {
  console.error('Cách dùng: node presentation/recording/record.mjs [--only A|--only B]')
  process.exit(2)
}

const children = new Set()
const abort = new AbortController()
let browser
let temporary
let baseURL

function launch(executable, args, options) {
  const child = spawn(executable, args, { cwd: root, detached: true, ...options })
  children.add(child)
  let log = ''
  const collect = chunk => { log = (log + chunk).slice(-16000) }
  child.stdout?.on('data', collect)
  child.stderr?.on('data', collect)
  const done = once(child, 'close').then(([code, signal]) => ({ code, signal, log }))
  void done.catch(() => {})
  return { child, done }
}

function signalProcess(child, signal) {
  if (!child.pid) return
  try { process.kill(-child.pid, signal) } catch (error) {
    if (error.code !== 'ESRCH') throw error
  }
}

async function terminate(processes) {
  for (const child of processes) signalProcess(child, 'SIGTERM')
  const deadline = now() + 2500
  while (processes.some(child => child.exitCode === null && child.signalCode === null) && now() < deadline) {
    await sleep(50)
  }
  for (const child of processes) {
    signalProcess(child, 'SIGKILL')
    children.delete(child)
  }
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    abort.abort(new Error(`Đã nhận ${signal}.`))
    for (const child of children) signalProcess(child, 'SIGTERM')
    void browser?.close().catch(() => {})
  })
}

async function reservePort() {
  const server = createServer()
  server.listen({ host, port: 0, exclusive: true })
  await once(server, 'listening')
  return server
}

async function boot(name, reservation, executable, args, settings) {
  const port = reservation.address().port
  await new Promise((resolve, reject) => reservation.close(error => error ? reject(error) : resolve()))
  const url = `http://${host}:${port}`
  const service = launch(executable, args(port), { env: { ...process.env, ...settings } })
  const exited = service.done.then(({ code, signal, log }) => {
    throw new Error(`${name} đã dừng (${code ?? signal}).\n${log}`)
  })
  const ready = async () => {
    const deadline = now() + 45000
    while (now() < deadline) {
      abort.signal.throwIfAborted()
      try {
        const reply = await fetch(`${url}/api/sections`, { signal: AbortSignal.timeout(900) })
        if (reply.ok && (await reply.json()).ok) return url
      } catch { /* Chờ dịch vụ mở cổng. */ }
      await sleep(120, undefined, { signal: abort.signal })
    }
    throw new Error(`${name} không phản hồi tại ${url}.`)
  }
  await Promise.race([exited, ready()])
  console.log(`${name} ${url}`)
  return url
}

async function withServices(name, record) {
  const directory = join(temporary, `data-${name}`)
  await mkdir(directory)
  const database = join(directory, 'worldcup.sqlite')
  await copyFile(join(backend, '.local/worldcup.sqlite'), database)
  const reservations = []
  try {
    for (let index = 0; index < 3; index++) reservations.push(await reservePort())
    const settings = { TICKETING_DATA_DIR: directory, TICKET_CLOCK_MS: '6000',
      GEMINI_API_KEY: '', OPENROUTER_API_KEY: '', PYTHON_DOTENV_DISABLED: '1',
      PYTHONDONTWRITEBYTECODE: '1' }
    const crowURL = await boot('Crow', reservations[0], core,
      () => [join(frontend, 'src/assets/demo-seats.json'), join(directory, 'holds.json')],
      { ...settings, TICKET_HTTP_PORT: String(reservations[0].address().port) })
    const apiURL = await boot('FastAPI', reservations[1], python,
      port => ['-m', 'uvicorn', '--app-dir', backend, 'api:app', '--host', host, '--port', String(port)],
      { ...settings, CROW_BASE_URL: crowURL, WORLDCUP_DB: database })
    baseURL = await boot('Vite', reservations[2], process.execPath,
      port => [vite, frontend, '--host', host, '--port', String(port), '--strictPort'],
      { ...settings, BACKEND_URL: apiURL, VITE_TICKET_MODE: 'live' })
    try {
      return await record()
    } finally {
      await Promise.all(browser.contexts().map(context => context.close()))
    }
  } finally {
    for (const reservation of reservations) if (reservation.listening) reservation.close()
    await terminate([...children])
  }
}

async function api(path, { data, status = data ? 201 : 200, code = 'OK' } = {}) {
  const response = await fetch(`${baseURL}/api${path}`, {
    ...(data && { method: 'POST', body: JSON.stringify(data), headers: { 'Content-Type': 'application/json' } }),
    signal: AbortSignal.any([abort.signal, AbortSignal.timeout(4000)]),
  })
  const result = await response.json()
  assert.equal(response.status, status, `${path}: HTTP ${response.status}, ${result.code}`)
  assert.equal(result.code, code, path)
  assert.equal(result.ok, status < 400, path)
  return result.value
}

async function readHold(id, status, section, customer) {
  const hold = await api(`/holds/${id}`)
  assert.equal(hold.hold_id, Number(id), 'Mã lượt phải giữ nguyên')
  assert.equal(hold.status, status, `Mã ${id}`)
  assert.equal(hold.section_id, section, `Khu của mã ${id}`)
  if (customer) assert.equal(hold.customer_id, customer)
  return hold
}

const create = (section, customer, queue = false) => api(queue ? '/waitlist' : '/holds', {
  data: { section_id: section, customer_id: customer },
})
const button = (page, name) => page.getByRole('button', { name, exact: true })
const heading = (page, name) => page.getByRole('heading', { name, exact: true })
const offer = (page, id) => page.locator(`[data-offer-id="${id}"]`)
const ticket = (page, status) => page.locator(`.hold-details .ticket-stub[data-status="${status}"]`)
const total = (page, part) => page.locator(`.overview-totals [data-part="${part}"] dd`)
const lookupField = page => page.getByLabel('Mã giữ vé', { exact: true })
const goto = (page, path) => page.goto(baseURL + path, { waitUntil: 'domcontentloaded' })

async function pageReady(page) {
  await page.locator('#demo-cursor').waitFor({ state: 'attached' })
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].filter(img => img.loading !== 'lazy').map(img => img.decode().catch(() => {})))
  })
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light')
  assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]), [1280, 800, 1.5])
  assert.equal(await page.getByText('Dữ liệu mẫu', { exact: true }).count(), 0)
}

async function textIs(locator, value) {
  const deadline = now() + 3500
  let shown
  do {
    await locator.waitFor({ state: 'visible' })
    shown = (await locator.innerText()).trim()
    if (typeof value === 'string' ? shown === value : value.test(shown)) return shown
    await sleep(60)
  } while (now() < deadline)
  throw new Error(`Giao diện trả "${shown}", cần "${value}".`)
}

async function receipt(page, status) {
  const value = await textIs(ticket(page, status).locator('.ticket-stub-code'), /^Mã giữ vé \d+$/)
  return Number(value.match(/\d+$/)[0])
}

// Giữ khung hợp lệ ngay trước thao tác trong khoảng giao diện đang chờ dữ liệu.
async function settledClick(actions, capture, target, ready) {
  let start
  await actions.click(target, () => { start = now() })
  const result = await ready()
  capture.gaps.push([start, now()])
  return result
}

const cuts = []
async function cut(id, capture, shoot) {
  const [duration, caption] = captions[id]
  const previous = cuts.at(-1)
  const start = previous?.capture === capture ? previous.start + previous.duration * 1000 : now()
  const end = start + duration * 1000
  try {
    await shoot(ms => until(start + ms))
    assert.ok(now() < end - 180, 'Thao tác chạm đường cắt.')
    await until(end)
    cuts.push({ id, duration, caption, start, capture })
    console.log(`Đã quay ${id} (${duration} giây)`)
  } catch (error) {
    throw new Error(`Clip ${id}: ${error.message}`, { cause: error })
  }
}

async function capture(page, name) {
  return startCapture(page, join(temporary, `cdp-${name}`))
}

async function recordA() {
  const page = await openPage(browser)
  const actions = new Actions(page)
  await goto(page, '/lich-thi-dau')
  const book = button(page, 'Chọn trận để đặt vé')
  await book.waitFor()
  await pageReady(page)
  const reel = await capture(page, 'A')
  const empty = await api('/overview')
  assert.equal(empty.recent.length, 0)
  assert.equal(await api('/next-expiring'), null)

  await cut('A1', reel, async at => {
    await at(850)
    await actions.click(button(page, 'Có đặt vé'))
    await at(3800)
    await settledClick(actions, reel, book, async () => {
      await heading(page, 'Danh sách vé').waitFor()
      await page.locator('.stadium-interactive').waitFor()
      await textIs(offer(page, '124-22').locator('small'), /Còn 5\/5 vé/)
    })
  })

  let id
  await cut('A2', reel, async at => {
    await at(850)
    await settledClick(actions, reel, offer(page, '124-22'), async () => {
      id = await receipt(page, 'HELD')
      await ticket(page, 'HELD').getByRole('timer').waitFor()
    })
    const hold = await readHold(id, 'HELD', 'DEMO-124')
    assert.ok(hold.remaining_ms > 26000 && hold.remaining_ms <= 30000)
    assert.equal((await api('/next-expiring')).hold_id, id)
    console.log(`API A2: ${id} HELD tại 124, đúng đỉnh heap`)
  })

  await cut('A3', reel, async at => {
    await at(750)
    await actions.click(button(page, 'Tiếp tục'))
    await at(3000)
    await settledClick(actions, reel, button(page, 'Xác nhận vé'), async () => {
      assert.equal(await receipt(page, 'CONFIRMED'), id)
      await textIs(page.locator('.u444 [aria-current="step"]'), /Hoàn tất/)
    })
    await readHold(id, 'CONFIRMED', 'DEMO-124')
    assert.equal(await api('/next-expiring'), null)
    console.log(`API A3: ${id} CONFIRMED, heap rỗng`)
  })

  await cut('A4', reel, async at => {
    await at(700)
    await settledClick(actions, reel, button(page, 'Tra mã vé'), async () => {
      await lookupField(page).waitFor()
    })
    await at(2250)
    await actions.type(lookupField(page), id)
    await at(3850)
    await settledClick(actions, reel, button(page, 'Tra mã').last(), async () => {
      await ticket(page, 'CONFIRMED').waitFor()
      await page.locator('.ticket-location-map [data-located="true"][data-map-section="124"]').waitFor()
    })
    assert.equal(await receipt(page, 'CONFIRMED'), id)
    await readHold(id, 'CONFIRMED', 'DEMO-124')
    console.log(`API A4: tra đúng ${id}, CONFIRMED tại 124`)
  })

  await cut('A5', reel, async at => {
    await at(800)
    await actions.type(lookupField(page), 999999, true)
    await at(3400)
    await settledClick(actions, reel, button(page, 'Tra mã').last(), async () => {
      await page.getByText('Không tìm thấy mã giữ vé.', { exact: true }).waitFor()
    })
    await api('/holds/999999', { status: 404, code: 'HOLD_NOT_FOUND' })
    console.log('API A5: 999999 trả HTTP 404 HOLD_NOT_FOUND')
  })
  await reel.stop()

  if (!only) {
    // Mở rộng danh sách hoạt động để C0 có nội dung thật khi cuộn.
    for (let index = 1; index <= 5; index++) await create('DEMO-128', `Demo-${index}`)
    await create(section113, 'Demo-6')
    await create(section113, 'Demo-7', true)
    await goto(page, '/')
    await textIs(total(page, 'confirmed'), '1')
    await textIs(total(page, 'waiting'), '1')
    await pageReady(page)
    const overview = await api('/overview')
    assert.equal(overview.totals.confirmed, 1)
    assert.equal(overview.totals.held, 6)
    assert.equal(overview.totals.waiting, 1)
    assert.ok(overview.totals.capacity > 0)
    const cover = await capture(page, 'C0')
    const mouse = new Actions(page)
    await cut('C0', cover, async at => {
      await at(3700)
      await mouse.scroll(215)
      await at(5100)
      assert.ok(await page.evaluate(() => scrollY > 30), 'Trang Tổng quan chưa cuộn.')
      await at(7900)
      await mouse.scroll(-115)
    })
    await cover.stop()
    console.log('API C0: tổng quan có 1 vé đã xác nhận, 6 lượt giữ và 1 lượt chờ')
  }
}

async function recordB() {
  const binh = await openPage(browser)
  const an = await openPage(browser)
  const mouse = new Actions(binh)
  const anMouse = new Actions(an)
  await goto(an, '/tra-ve')
  await pageReady(an)
  await goto(binh, '/dat-ve')
  await offer(binh, '113-21').waitFor()
  await pageReady(binh)

  const dungHold = await create('DEMO-128', 'Dũng')
  await sleep(450)
  const anh = await create(section113, 'An')
  // Dùng đúng kho vé của UI để An sở hữu lượt vừa tạo bằng API.
  await an.evaluate(hold => localStorage.setItem('dsa-my-tickets-v1', JSON.stringify([{
    holdId: hold.hold_id, token: hold.access_token, customerId: 'An', status: 'HELD',
  }])), anh)
  await goto(an, `/tra-ve?ma=${anh.hold_id}`)
  assert.equal(await receipt(an, 'HELD'), anh.hold_id)

  // Tải lại danh sách vé để khung đầu cho thấy khu 113 đã kín.
  await goto(binh, '/dat-ve')
  await textIs(offer(binh, '113-21').locator('small'), /Hết vé/)
  await binh.locator('.stadium-interactive').waitFor()
  await pageReady(binh)
  const initial = await capture(binh, 'B1-B2')
  let bId
  let chi

  await cut('B1', initial, async at => {
    await at(650)
    await mouse.click(offer(binh, '113-21'))
    await textIs(binh.locator('.offer-detail-meta [data-slot="badge"]'), 'Hết vé')
    await at(2450)
    await mouse.type(binh.getByLabel('Mã khách', { exact: true }), 'Bình')
    await at(4630)
    await settledClick(mouse, initial, button(binh, 'Đăng ký chờ'), async () => {
      bId = await receipt(binh, 'WAITING')
    })
    await readHold(bId, 'WAITING', section113, 'Bình')
    chi = await create(section113, 'Chi', true)
    await readHold(chi.hold_id, 'WAITING', section113, 'Chi')
    assert.ok(bId < chi.hold_id)
    console.log(`API B1: Bình ${bId} WAITING trước Chi ${chi.hold_id} tại 113`)
  })

  await cut('B2', initial, async at => {
    await at(570)
    await settledClick(mouse, initial, button(binh, 'Tổng quan'), async () => {
      await textIs(total(binh, 'waiting'), '2')
      await heading(binh, 'Sắp hết hạn').waitFor()
      await binh.getByRole('button', { name: /Phân khu 113 2 người chờ/ }).waitFor()
    })
    const overview = await api('/overview')
    assert.equal(overview.totals.waiting, 2)
    assert.equal(overview.sections.find(section => section.section_id === section113).waiting, 2)
    assert.equal((await api('/next-expiring')).hold_id, dungHold.hold_id)
    const dung = await readHold(dungHold.hold_id, 'HELD', 'DEMO-128', 'Dũng')
    const anHold = await readHold(anh.hold_id, 'HELD', section113, 'An')
    assert.ok(dung.remaining_ms < anHold.remaining_ms)
    await at(2500)
    await mouse.scroll(150)
    console.log(`API B2: 2 lượt chờ, Dũng ${dungHold.hold_id} hết hạn trước An ${anh.hold_id}`)
  })
  await initial.stop()

  const cancelReel = await capture(an, 'B3')
  let expiry
  await cut('B3', cancelReel, async at => {
    await at(680)
    await anMouse.click(button(an, 'Hủy lượt giữ'))
    await readHold(anh.hold_id, 'HELD', section113, 'An')
    await at(2550)
    assert.equal((await api('/next-expiring')).hold_id, dungHold.hold_id)
    const cancel = an.waitForResponse(response => new URL(response.url()).pathname === `/api/holds/${anh.hold_id}/cancel`
      && response.request().method() === 'POST')
    await settledClick(anMouse, cancelReel, button(an, 'Bấm lần nữa để hủy'), async () => {
      const response = await cancel
      assert.equal(response.status(), 200)
      const result = await response.json()
      assert.equal(result.value.hold.hold_id, anh.hold_id)
      assert.equal(result.value.hold.status, 'CANCELLED')
      assert.equal(result.value.promoted.hold_id, bId)
      assert.equal(result.value.promoted.status, 'HELD')
      assert.equal(await receipt(an, 'CANCELLED'), anh.hold_id)
    })
    await readHold(anh.hold_id, 'CANCELLED', section113, 'An')
    const promoted = await readHold(bId, 'HELD', section113, 'Bình')
    expiry = now() + promoted.remaining_ms
    await readHold(chi.hold_id, 'WAITING', section113, 'Chi')
    console.log(`API B3: An ${anh.hold_id} CANCELLED ngoài đỉnh, cấp cho Bình với mã ${bId}`)
  })
  await cancelReel.stop()

  const follow = await capture(binh, 'B4-B6')
  await cut('B4', follow, async at => {
    await mouse.scroll(-180)
    const notice = binh.locator('.promotion-notice')
    await textIs(notice.locator('p'), new RegExp(`mã ${bId} · Phân khu 113 đã được cấp vé`))
    await readHold(bId, 'HELD', section113, 'Bình')
    await at(4350)
    await settledClick(mouse, follow, notice.getByRole('button', { name: 'Xem vé' }), async () => {
      assert.equal(await receipt(binh, 'HELD'), bId)
      await ticket(binh, 'HELD').getByRole('timer').waitFor()
    })
    // Đưa chuột ra ngoài tấm vé, để mã và đồng hồ luôn rõ.
    await mouse.move(680, 93)
    console.log(`API B4: Bình vẫn là ${bId}, HELD tại 113`)
  })

  await cut('B5', follow, async () => {
    const timer = ticket(binh, 'HELD').getByRole('timer')
    await timer.waitFor()
    await readHold(bId, 'HELD', section113, 'Bình')
    await readHold(chi.hold_id, 'WAITING', section113, 'Chi')
    assert.equal((await api('/next-expiring')).hold_id, bId)
    await until(expiry - 550)
    await binh.waitForFunction(() => document.querySelector('.hold-details [role="timer"]')?.textContent === '00:00',
      null, { timeout: 1600 })
    assert.equal(await receipt(binh, 'EXPIRED'), bId)
    await readHold(bId, 'EXPIRED', section113, 'Bình')
    await readHold(chi.hold_id, 'HELD', section113, 'Chi')
    assert.equal((await api('/next-expiring')).hold_id, chi.hold_id)
    console.log(`API B5: Bình ${bId} EXPIRED, Chi ${chi.hold_id} HELD với mã cũ`)
  })

  await cut('B6', follow, async at => {
    await at(740)
    await mouse.type(lookupField(binh), anh.hold_id, true)
    await at(2800)
    await settledClick(mouse, follow, button(binh, 'Tra mã').last(), async () => {
      assert.equal(await receipt(binh, 'CANCELLED'), anh.hold_id)
    })
    await readHold(anh.hold_id, 'CANCELLED', section113, 'An')
    console.log(`API B6: lịch sử của An ${anh.hold_id} vẫn CANCELLED`)
  })
  await follow.stop()
}

async function ff(args) {
  abort.signal.throwIfAborted()
  const { child, done } = launch(ffmpeg, ['-hide_banner', '-nostdin', '-y', ...args])
  try {
    const result = await done
    if (result.code !== 0) throw new Error(`FFmpeg (${result.code ?? result.signal}): ${result.log}`)
    return result.log
  } finally {
    children.delete(child)
  }
}

async function encodeAndCheck(clip, previous, staging, check) {
  const { id, duration, caption } = clip
  const sequence = join(temporary, `sequence-${id}`)
  const file = join(staging, `${id}.mp4`)
  await sample(clip, sequence, previous)
  await ff(['-loglevel', 'error', '-framerate', String(fps), '-i', join(sequence, '%05d.jpg'),
    '-an', '-vf', 'scale=in_range=full:out_range=limited,format=yuv420p', '-c:v', 'libx264',
    '-crf', '18', '-preset', 'fast', '-threads', '4', '-movflags', '+faststart', file])
  await rm(sequence, { recursive: true })
  const decoded = await ff(['-xerror', '-progress', 'pipe:1', '-i', file, '-map', '0:v:0', '-an', '-f', 'null', '-'])
  assert.match(decoded, /Stream #0:0.*Video: h264.*yuv420p.*1920x1200.*30 fps/)
  const count = Number([...decoded.matchAll(/^frame=(\d+)\s*$/gm)].at(-1)?.[1])
  assert.equal(count, duration * fps, id)
  assert.ok(!/Stream #\d+:\d+.*Audio:/.test(decoded), id)
  await ff(['-loglevel', 'error', '-i', file, '-vf',
    `select=eq(n\\,0)+eq(n\\,${Math.floor(count / 2)})+eq(n\\,${count - 1})`,
    '-fps_mode', 'vfr', '-q:v', '2', join(check, `${id}-%d.jpg`)])
  await copyFile(join(check, `${id}-3.jpg`), join(staging, `${id}.jpg`))
  console.log(`FFmpeg ${id}: ${(count / fps).toFixed(2)} s · 1920×1200 · ${count} khung`)
  return { id, src: `/clips/${id}.mp4`, poster: `/clips/${id}.jpg`, duration: count / fps, caption }
}

async function publish(staging, manifests) {
  await mkdir(output, { recursive: true })
  const manifest = join(output, 'clips.json')
  const old = await readFile(manifest, 'utf8').then(JSON.parse).catch(error => {
    if (error.code === 'ENOENT') return { clips: [] }
    throw error
  })
  const current = new Map((only ? old.clips : []).map(clip => [clip.id, clip]))
  for (const clip of manifests) current.set(clip.id, clip)
  const clips = Object.keys(captions).flatMap(id => current.has(id) ? [current.get(id)] : [])
  const names = await readdir(staging)
  const kept = (await readdir(output)).filter(name => !names.includes(name) && name !== 'clips.json')
  const json = JSON.stringify({ clips }, null, 2) + '\n'
  let bytes = Buffer.byteLength(json)
  for (const name of names) bytes += (await stat(join(staging, name))).size
  for (const name of kept) bytes += (await stat(join(output, name))).size
  assert.ok(bytes < 40_000_000, `public/clips vượt giới hạn: ${bytes} byte.`)
  const swap = await mkdtemp(join(output, '.record-'))
  try {
    for (const name of names) await copyFile(join(staging, name), join(swap, name))
    await writeFile(join(swap, 'clips.json'), json)
    for (const name of [...names, 'clips.json']) await rename(join(swap, name), join(output, name))
  } finally {
    await rm(swap, { recursive: true, force: true })
  }
  console.log(`public/clips: ${(bytes / 1_000_000).toFixed(2)} MB`)
}

try {
  for (const executable of [core, python]) await access(executable, constants.X_OK)
  await access(vite)
  const { chromium } = createRequire(join(frontend, 'package.json'))('playwright')
  await mkdir(join(raw, 'clips'), { recursive: true })
  temporary = await mkdtemp(join(raw, 'clips', 'record-'))
  browser = await chromium.launch({ args: ['--force-device-scale-factor=1.5', '--disable-partial-raster',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] })
  if (only !== 'B') await withServices('A', recordA)
  if (only !== 'A') await withServices('B', recordB)
  await browser.close()

  const staging = join(temporary, 'output')
  const check = join(raw, 'check')
  await mkdir(staging)
  await mkdir(check, { recursive: true })
  const manifests = []
  for (const [index, clip] of cuts.entries()) {
    manifests.push(await encodeAndCheck(clip, cuts[index - 1], staging, check))
  }
  await publish(staging, manifests)
} catch (error) {
  console.error(error.message)
  process.exitCode = abort.signal.aborted ? 130 : 1
} finally {
  await browser?.close().catch(() => {})
  await terminate([...children])
  if (temporary) await rm(temporary, { recursive: true, force: true })
}
