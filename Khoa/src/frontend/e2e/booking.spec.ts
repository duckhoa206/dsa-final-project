// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Kiểm thử giao diện giữ vé tự động và trợ lý

import { expect, test, type Page } from '@playwright/test'

async function openBooking(page: Page) {
  await page.goto('/lich-thi-dau')
  await page.getByRole('button', { name: 'Có đặt vé', exact: true }).click()
  await page.getByRole('button', { name: 'Chọn trận để đặt vé' }).click()
}

async function selectOffer(page: Page, offer: string) {
  const trigger = page.locator(`[data-offer-id="${offer}"]`)
  await trigger.focus()
  await trigger.press('Enter')
}

async function currentReceipt(page: Page) {
  const receipt = page.locator('.booking-result strong').first()
  await expect(receipt).toHaveText(/^Mã giữ vé \d+$/)
  return (await receipt.innerText()).match(/\d+$/)![0]
}

test('chọn ghế giữ ngay, giảm sức chứa, tiến và lùi qua các bước', async ({ page }, info) => {
  await openBooking(page)
  await expect(page.getByText('Giờ mô phỏng', { exact: true })).toHaveCount(0)
  const stepper = page.getByRole('list', { name: 'Tiến trình đặt vé' })
  await expect(stepper.locator('[aria-current="step"]')).toHaveText('2Chọn vé')
  await expect(stepper.getByRole('button', { name: 'Hoàn tất' })).toBeDisabled()
  await selectOffer(page, '101-22')
  const code = await currentReceipt(page)
  const timer = page.getByRole('timer')
  await expect(timer).toHaveText(/00:\d\d/)
  const start = await timer.innerText()
  await expect(timer).not.toHaveText(start)
  const inventory = await (await page.request.get('/api/sections')).json()
  expect(inventory.value.sections.find((section: {section_id: string}) => section.section_id === 'DEMO-101-22').available).toBe(0)
  await expect(page.locator('.stadium-interactive [data-map-section="101"][data-selected="true"]').first()).toBeVisible()
  await page.locator('.ticket-offers').screenshot({ path: info.outputPath('giu-ve.png') })
  await stepper.getByRole('button', { name: /Chọn vé/ }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(stepper.getByRole('button', { name: /Xác nhận/ })).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  await expect(stepper.getByRole('button', { name: /Chọn vé/ })).toBeFocused()
  await page.getByRole('button', { name: 'Tiếp tục' }).click()
  await expect(timer).toBeVisible()
  await expect(page.getByRole('button', { name: 'Tra vé', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Xác nhận vé' }).click()
  await expect(stepper.locator('[aria-current="step"]')).toHaveText('4Hoàn tất')
  await expect.poll(async () => (await (await page.request.get(`/api/holds/${code}`)).json()).value.status).toBe('CONFIRMED')
  await page.getByRole('button', { name: 'Tra vé', exact: true }).click()
  await expect(page.locator('.ticket-location-map [data-located="true"][data-map-section="101"]')).toBeVisible()
})

test('hạn tự hết và cấp cho người chờ đầu tiên', async ({ page, browser }) => {
  await openBooking(page)
  await selectOffer(page, '113-21')
  const code = await currentReceipt(page)
  const other = await browser.newPage()
  try {
    await openBooking(other)
    await selectOffer(other, '113-21')
    await other.getByLabel('Mã khách').fill('e2e-cho-1')
    await other.getByRole('button', { name: 'Đăng ký chờ' }).click()
    const first = await currentReceipt(other)
    await other.getByRole('button', { name: 'Nhập mã khách khác' }).click()
    await other.getByLabel('Mã khách').fill('e2e-cho-2')
    await other.getByRole('button', { name: 'Đăng ký chờ' }).click()
    const second = await currentReceipt(other)
    await expect(page.getByText('Đã hết hạn', { exact: true })).toBeVisible({ timeout: 18000 })
    const readStatus = async (id: string) => (await (await page.request.get(`/api/holds/${id}`)).json()).value.status
    expect(await readStatus(code)).toBe('EXPIRED')
    expect(await readStatus(first)).toBe('HELD')
    expect(await readStatus(second)).toBe('WAITING')
  } finally {
    await other.close()
  }
})

test('về danh sách trước khi xác nhận trả ghế về sức chứa', async ({ page }) => {
  await openBooking(page)
  await selectOffer(page, '126-23')
  const code = await currentReceipt(page)
  await page.getByRole('button', { name: 'Tiếp tục' }).click()
  await expect(page.getByRole('timer')).toBeVisible()
  await page.getByRole('button', { name: 'Hủy lượt giữ', exact: true }).click()
  expect((await (await page.request.get(`/api/holds/${code}`)).json()).value.status).toBe('HELD')
  await page.getByRole('button', { name: 'Bấm lần nữa để hủy' }).click()
  await expect(page.locator('.u444 [aria-current="step"]')).toHaveText('2Chọn vé')
  await expect(page.getByRole('heading', { name: 'Danh sách vé' })).toBeVisible()
  await expect.poll(async () => (await (await page.request.get(`/api/holds/${code}`)).json()).value.status).toBe('CANCELLED')
})

for (const width of [390, 768, 1440]) {
  for (const theme of ['light', 'dark']) {
    test(`bong bóng và tiến trình ${width}px ${theme}`, async ({ page }, info) => {
      await page.setViewportSize({ width, height: 900 })
      await page.addInitScript(value => localStorage.setItem('dsa-ticket-theme', value), theme)
      await openBooking(page)
      const main = page.locator('.booking-grid')
      const before = await main.boundingBox()
      const launcher = page.getByRole('button', { name: 'Mở trợ lý vé' })
      const launcherBox = await launcher.boundingBox()
      expect(launcherBox).not.toBeNull()
      expect(width - launcherBox!.x - launcherBox!.width).toBe(16)
      await launcher.focus()
      await page.keyboard.press('Enter')
      const chat = page.getByRole('dialog', { name: 'Trợ lý tư vấn' })
      await expect(chat).toBeVisible()
      await expect(chat.getByText('Xin chào bạn!')).toBeVisible()
      await expect(page.locator('.u444 .is-cur .u444-dot')).toHaveCount(1)
      await expect.poll(() => page.locator('.u444 .is-cur .u444-dot')
        .evaluate(dot => getComputedStyle(dot, '::after').animationName)).toBe('none')
      expect(await main.boundingBox()).toEqual(before)
      const prompt = chat.getByRole('button', { name: 'Khu nào còn chỗ?' })
      const guide = chat.getByRole('button', { name: 'Cách đặt vé' })
      await expect(guide).toBeFocused()
      await prompt.focus()
      await page.keyboard.press('Enter')
      await expect(chat.getByText('Trợ lý tư vấn', { exact: true }).last()).toBeVisible()
      await expect(chat.getByText('Xin chào bạn!')).toHaveCount(0)
      await expect(chat.getByText(/Khu \S+ · Hàng \S+ · \d+ chỗ/).first()).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      if (width !== 768) await chat.screenshot({ path: info.outputPath('tro-ly.png') })
      await expect(chat.getByLabel('Câu hỏi về vé')).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(launcher).toBeFocused()
      await expect(chat).toHaveCount(0)
      if (width !== 768) await page.locator('.u444').screenshot({ path: info.outputPath('tien-trinh.png') })
    })
  }
}

test('câu hỏi tư vấn tự chọn Gemini, dự phòng nếu thiếu cấu hình', async ({ page }) => {
  await openBooking(page)
  await page.getByRole('button', { name: 'Mở trợ lý vé' }).click()
  const chat = page.getByRole('dialog', { name: 'Trợ lý tư vấn' })
  await chat.getByLabel('Câu hỏi về vé').fill('Bạn gợi ý khu nào phù hợp?')
  await chat.getByRole('button', { name: 'Gửi câu hỏi' }).click()
  await expect(chat.getByText('Trợ lý tư vấn', { exact: true }).last()).toBeVisible()
  await expect(chat.getByText(/Hiện còn \d+ chỗ/)).toBeVisible()
  await expect(chat.getByText(/Gemini chưa được cấu hình|Cục bộ/)).toHaveCount(0)
})

test('chat gửi lại theo hợp đồng cũ khi backend demo chưa khởi động lại', async ({ page }) => {
  await openBooking(page)
  const bodies: unknown[] = []
  await page.route('**/api/advisor', async route => {
    const body = route.request().postDataJSON()
    bodies.push(body)
    if (!body.mode) {
      return route.fulfill({ status: 400, json: { ok: false, code: 'INVALID_INPUT', value: null } })
    }
    return route.continue()
  })
  await page.getByRole('button', { name: 'Mở trợ lý vé' }).click()
  const chat = page.getByRole('dialog', { name: 'Trợ lý tư vấn' })
  await chat.getByRole('button', { name: 'Khu nào còn chỗ?' }).click()
  await expect(chat.getByText(/Hiện còn \d+ chỗ/)).toBeVisible()
  expect(bodies).toEqual([{ question: 'Khu nào còn chỗ?' }, { question: 'Khu nào còn chỗ?', mode: 'local' }])
})

test('kéo bong bóng và về góc dưới phải khi tải lại', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('ticket-chat-position', '{"x":30,"y":70}'))
  await openBooking(page)
  const launcher = page.getByRole('button', { name: 'Mở trợ lý vé' })
  const bounds = (await launcher.boundingBox())!
  expect(bounds.x + bounds.width).toBe(374)
  expect(bounds.y + bounds.height).toBe(828)
  await page.mouse.move(bounds.x + 20, bounds.y + 20)
  await page.mouse.down()
  await page.mouse.move(50, 90, { steps: 6 })
  await page.mouse.up()
  await expect(launcher).toHaveAttribute('aria-expanded', 'false')
  await expect.poll(async () => Math.round((await launcher.boundingBox())?.x ?? 0)).toBe(30)
  await launcher.click()
  const chat = page.getByRole('dialog')
  await expect(chat).toBeVisible()
  const panel = (await chat.boundingBox())!
  expect(panel.x).toBeGreaterThanOrEqual(0)
  expect(panel.x + panel.width).toBeLessThanOrEqual(390)
  expect(panel.y + panel.height).toBeLessThanOrEqual(844)
  await page.reload()
  await expect(launcher).toBeVisible()
  const reset = (await launcher.boundingBox())!
  expect(reset.x + reset.width).toBe(374)
  expect(reset.y + reset.height).toBe(828)
})

test('lọc theo ngân sách và mở khu mà không giữ ghế', async ({ page }) => {
  await openBooking(page)
  const before = (await (await page.request.get('/api/sections')).json()).value.sections
  await page.getByRole('button', { name: 'Mở trợ lý vé' }).click()
  const chat = page.getByRole('dialog')
  const input = chat.getByRole('textbox')
  await input.fill('Tìm 2 vé dưới 100 USD')
  await input.press('Enter')
  const preview = chat.getByRole('button', { name: /Xem khu / }).first()
  await expect(preview).toBeVisible()
  await expect(chat.getByText(/Tiêu chuẩn ·/).first()).toBeVisible()
  await preview.click()
  await expect(page.locator('.stadium-section[data-preview="true"]').first()).toBeVisible()
  expect((await (await page.request.get('/api/sections')).json()).value.sections).toEqual(before)
})

test('phiếu hỗ trợ loại bỏ dữ liệu nhạy cảm khỏi hội thoại và request', async ({ page }) => {
  await openBooking(page)
  await page.getByRole('button', { name: 'Mở trợ lý vé' }).click()
  const chat = page.getByRole('dialog')
  const input = chat.getByRole('textbox')
  const request = page.waitForRequest(req => req.url().endsWith('/api/advisor') && req.method() === 'POST')
  await input.fill('Lỗi thanh toán, email example@example.test, thẻ 4111 1111 1111 1111, CVV 123')
  await input.press('Enter')
  const payload = (await request).postData()!
  expect(payload).not.toContain('example@example.test')
  expect(payload).not.toContain('4111')
  expect(payload).not.toContain('123')
  await chat.getByRole('button', { name: 'Tạo phiếu hỗ trợ' }).click()
  await expect(chat.getByText(/Mã phiếu hỗ trợ/)).toBeVisible()
  await expect(chat.getByText(/example@example\.test|4111/)).toHaveCount(0)
})

test('mẫu 086 hiện dần chữ, dừng giữa câu và tạo lại', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await openBooking(page)
  await page.getByRole('button', { name: 'Mở trợ lý vé' }).click()
  const chat = page.getByRole('dialog')
  await page.route('**/api/advisor', route => route.fulfill({ json: {
    ok: true, code: 'OK', value: {
      answer: 'Bạn có thể xem số ghế còn trống, các khu đang nhận giữ vé và thông tin từng hàng ghế trên sơ đồ. '.repeat(4),
      mode: 'local', sections: [], fallback: null, gemini_note: null,
    },
  } }), { times: 1 })
  await chat.getByRole('button', { name: 'Khu nào còn chỗ?' }).click()
  await expect(chat.getByRole('status', { name: 'Trợ lý đang trả lời' })).toBeVisible()
  await expect(chat.locator('.u086-caret')).toBeVisible()
  await chat.getByRole('button', { name: 'Dừng', exact: true }).click()
  await expect(chat.getByText('Đã dừng câu trả lời.')).toBeVisible()
  await expect(chat.locator('.u086-caret')).toHaveCount(0)
  await chat.getByRole('button', { name: 'Tạo lại' }).click()
  await expect(chat.getByText(/Hiện còn \d+ chỗ\./, { exact: true })).toBeVisible()
  await expect(chat.getByRole('button', { name: 'Tạo lại' })).toBeEnabled()
  await expect(chat.locator('.u086-q')).toHaveCount(1)
  await chat.screenshot({ path: info.outputPath('streaming-chat.png') })
})

test('thời gian giữ ghế trong Tra mã vé giảm từng giây', async ({ page }) => {
  const receipt = await (await page.request.post('/api/holds', {
    data: { section_id: 'DEMO-139-24', customer_id: 'e2e-clock-lookup' },
  })).json()
  expect(receipt.ok).toBe(true)
  await page.goto('/')
  await page.getByRole('button', { name: 'Tra mã vé', exact: true }).click()
  await page.getByLabel('Mã giữ vé', { exact: true }).fill(String(receipt.value.hold_id))
  await page.getByRole('button', { name: 'Tra mã', exact: true }).last().click()
  const clock = page.getByRole('timer')
  await expect(clock).toHaveText(/^00:\d\d$/)
  await expect(page.getByText('Hạn giữ chỗ', { exact: true })).toHaveCount(0)
  const seconds = Number((await clock.innerText()).split(':')[1])
  await expect(clock).toHaveText(`00:${String(seconds - 1).padStart(2, '0')}`, { timeout: 1400 })
  await page.request.post(`/api/holds/${receipt.value.hold_id}/cancel`, {
    headers: { 'X-Hold-Token': receipt.value.access_token },
  })
})

test('khu nhiều vé bán đủ sức chứa rồi mới xếp chờ', async ({ page, browser }) => {
  const readStatus = async (id: number) => (await (await page.request.get(`/api/holds/${id}`)).json()).value.status
  const others = []
  for (let index = 0; index < 4; index++) {
    others.push((await (await page.request.post('/api/holds', {
      data: { section_id: 'DEMO-124', customer_id: `e2e-khu-${index}` },
    })).json()).value)
  }
  await openBooking(page)
  const row = page.locator('[data-offer-id="124-22"]')
  await expect(row).toContainText('Vé theo khu')
  await expect(row).toContainText('Còn 1/5 vé')
  await selectOffer(page, '124-22')
  await currentReceipt(page)
  await expect(page.getByText('Bạn đang giữ vé')).toBeVisible()
  await expect(page.locator('.booking-result')).toContainText('Phân khu 124')
  await expect(page.locator('.ticket-offers')).not.toContainText('Ghế demo')

  const late = await browser.newPage()
  try {
    await openBooking(late)
    await selectOffer(late, '124-22')
    await late.getByLabel('Mã khách').fill('e2e-khu-cho')
    await late.getByRole('button', { name: 'Đăng ký chờ' }).click()
    const waiting = Number(await currentReceipt(late))
    expect(await readStatus(waiting)).toBe('WAITING')
    await page.request.post(`/api/holds/${others[0].hold_id}/cancel`, {
      headers: { 'X-Hold-Token': others[0].access_token },
    })
    expect(await readStatus(waiting)).toBe('HELD')
  } finally {
    await late.close()
  }
})

test('mỗi trang có địa chỉ riêng, tải lại và nút lùi giữ đúng trang', async ({ page }) => {
  for (const [path, heading] of [
    ['/dat-ve', 'Đặt vé'], ['/tra-ve', 'Tra mã vé'], ['/huong-dan', 'Hướng dẫn'],
    ['/cai-dat', 'Hồ sơ & Cài đặt'], ['/thong-ke/bang-xep-hang', 'Bảng xếp hạng'],
  ]) {
    await page.goto(path)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible()
  }
  const before = (await (await page.request.get('/api/sections')).json()).value.sections
  await page.goto('/dat-ve')
  await expect(page.getByRole('heading', { name: 'Danh sách vé' })).toBeVisible()
  expect((await (await page.request.get('/api/sections')).json()).value.sections).toEqual(before)
  await page.getByRole('button', { name: 'Tra mã vé', exact: true }).click()
  await expect(page).toHaveURL(/\/tra-ve$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/dat-ve$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Đặt vé' })).toBeVisible()
  await page.goto('/tra-ve?ma=999999')
  await expect(page.getByText('Không tìm thấy mã giữ vé.')).toBeVisible()
})

test('tổng quan cập nhật khi người khác giữ, xếp chờ và hủy', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible()
  const total = (label: string) => page.locator('.overview-totals > div', { hasText: label }).locator('dd')
  await expect(total('Đang giữ')).toHaveText(/^\d+$/)
  const waitingBefore = Number(await total('Đang chờ').innerText())
  const hold = (await (await page.request.post('/api/holds', {
    data: { section_id: 'DEMO-212-19', customer_id: 'e2e-tong-quan' },
  })).json()).value
  const waiting = (await (await page.request.post('/api/waitlist', {
    data: { section_id: 'DEMO-212-19', customer_id: 'e2e-tong-quan-cho' },
  })).json()).value
  await expect(total('Đang chờ')).toHaveText(String(waitingBefore + 1), { timeout: 7000 })
  const queue = page.getByRole('button', { name: /Phân khu 212 1 người chờ/ })
  await expect(queue).toBeVisible()
  await expect(page.locator('.overview-recent')).toContainText(`Mã ${waiting.hold_id} · Phân khu 212`)
  const sections = (await (await page.request.get('/api/sections')).json()).value.sections
  await queue.click()
  await expect(page).toHaveURL(/\/dat-ve$/)
  await expect(page.locator('.stadium-section[data-preview="true"]').first()).toBeVisible()
  expect((await (await page.request.get('/api/sections')).json()).value.sections).toEqual(sections)
  for (const item of [waiting, hold]) {
    await page.request.post(`/api/holds/${item.hold_id}/cancel`, { headers: { 'X-Hold-Token': item.access_token } })
  }
  await page.goBack()
  await expect(total('Đang chờ')).toHaveText(String(waitingBefore), { timeout: 7000 })
  await page.route('**/api/overview', route => route.abort())
  await expect(page.getByText(/Số liệu bên dưới chưa được cập nhật/)).toBeVisible({ timeout: 7000 })
  await expect(total('Đang chờ')).toHaveText(String(waitingBefore))
})

test('tải lại trang khi đang giữ vẫn xác nhận được', async ({ page }) => {
  await openBooking(page)
  await selectOffer(page, '225A-22')
  const code = await currentReceipt(page)
  await page.reload()
  expect(await currentReceipt(page)).toBe(code)
  await expect(page.getByRole('timer').first()).toBeVisible()
  await page.getByRole('button', { name: 'Tiếp tục' }).click()
  await page.getByRole('button', { name: 'Xác nhận vé' }).click()
  await expect.poll(async () => (await (await page.request.get(`/api/holds/${code}`)).json()).value.status).toBe('CONFIRMED')
  await page.goto('/')
  await expect(page.locator('section[aria-labelledby="overview-mine"]')).toContainText(`Mã ${code} · Phân khu 225A`)
})

test('lượt chờ vẫn theo dõi được sau khi chọn ghế khác và báo khi được cấp', async ({ page }) => {
  const blocker = (await (await page.request.post('/api/holds', {
    data: { section_id: 'DEMO-237-18', customer_id: 'e2e-chan-cho' },
  })).json()).value
  await openBooking(page)
  await selectOffer(page, '237-18')
  await page.getByLabel('Mã khách').fill('e2e-toi-cho')
  await page.getByRole('button', { name: 'Đăng ký chờ' }).click()
  const code = await currentReceipt(page)
  await page.getByRole('button', { name: 'Về danh sách vé' }).click()
  await selectOffer(page, '250A-19')
  await currentReceipt(page)
  await expect(page.locator('.waiting-strip')).toContainText(`mã ${code} · Phân khu 237`)
  await page.request.post(`/api/holds/${blocker.hold_id}/cancel`, { headers: { 'X-Hold-Token': blocker.access_token } })
  const notice = page.locator('.promotion-notice')
  await expect(notice).toContainText(`Lượt chờ mã ${code} · Phân khu 237 đã được cấp vé`, { timeout: 7000 })
  await page.getByRole('button', { name: 'Thông báo' }).click()
  await expect(page.getByRole('button', { name: `Mã ${code} đã được cấp vé` })).toBeVisible()
  await page.keyboard.press('Escape')
  await notice.getByRole('button', { name: 'Xem vé' }).click()
  await expect(page).toHaveURL(new RegExp(`/tra-ve\\?ma=${code}$`))
  await page.getByRole('button', { name: 'Xác nhận vé' }).click()
  await expect(notice).toHaveCount(0, { timeout: 7000 })
})

test('lịch ghim trận có vé, nền phẳng theo mặc định và danh sách lọc được vé còn', async ({ page }) => {
  // Cài đặt bản cũ đã tự lưu nền động thì vẫn phải về nền phẳng.
  await page.addInitScript(() => localStorage.setItem('dsa-ticket-background-settings-v1',
    JSON.stringify({ gradient: { enabled: true }, liquid: { enabled: true } })))
  await page.goto('/lich-thi-dau')
  await expect(page.locator('.fixture-card').first()).toHaveAttribute('data-bookable', 'true')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('dsa-ticket-background-settings-v2')!))
  expect([saved.gradient.enabled, saved.liquid.enabled]).toEqual([false, false])
  const hold = (await (await page.request.post('/api/holds', {
    data: { section_id: 'DEMO-314-20', customer_id: 'e2e-loc' },
  })).json()).value
  await page.goto('/dat-ve')
  await expect(page.locator('[data-offer-id="314-20"]')).toContainText('Tầng 3 · Hết vé')
  await page.getByRole('button', { name: 'Còn vé', exact: true }).click()
  await expect(page.locator('[data-offer-id="314-20"]')).toHaveCount(0)
  await expect(page.locator('[data-offer-id="324-22"]')).toBeVisible()
  await page.request.post(`/api/holds/${hold.hold_id}/cancel`, { headers: { 'X-Hold-Token': hold.access_token } })
})

test('mobile hiện tên trang, bớt nhãn sơ đồ và tra lại vé đã giữ', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openBooking(page)
  await expect(page.locator('.toolbar-page')).toHaveText('Đặt vé')
  await expect(page.locator('.stadium-interactive .stadium-label[data-available="false"]').first()).toBeHidden()
  await page.getByRole('button', { name: 'Phóng to', exact: true }).click()
  await expect(page.locator('.stadium-interactive .stadium-label[data-available="false"]').first()).toBeVisible()
  await selectOffer(page, '333-21')
  const code = await currentReceipt(page)
  await page.goto('/tra-ve')
  await page.getByRole('button', { name: new RegExp(`^Mã ${code} · Phân khu 333`) }).click()
  await expect(page).toHaveURL(new RegExp(`/tra-ve\\?ma=${code}$`))
  await expect(page.locator('.hold-details')).toContainText(`Mã giữ vé ${code}`)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.getByRole('button', { name: 'Hủy lượt giữ' }).click()
  await page.getByRole('button', { name: 'Bấm lần nữa để hủy' }).click()
})

test('chỉ người có mã bí mật mới hủy được lượt', async ({ page, browser }) => {
  await openBooking(page)
  await selectOffer(page, '146-20')
  const code = await currentReceipt(page)

  expect((await page.request.post(`/api/holds/${code}/cancel`)).status()).toBe(403)
  expect((await page.request.post(`/api/holds/${code}/confirm`, {
    headers: { 'X-Hold-Token': '0'.repeat(32) },
  })).status()).toBe(403)
  const lookup = await (await page.request.get(`/api/holds/${code}`)).json()
  expect(lookup.value.status).toBe('HELD')
  expect(lookup.value).not.toHaveProperty('access_token')

  const token: string = await page.evaluate(id => JSON.parse(localStorage.getItem('dsa-my-tickets-v1')!)
    .find((item: { holdId: number }) => item.holdId === Number(id)).token, code)
  const other = await browser.newPage()
  try {
    await other.goto('/')
    await other.getByRole('button', { name: 'Tra mã vé', exact: true }).click()
    await other.getByLabel('Mã giữ vé', { exact: true }).fill(code)
    await other.getByRole('button', { name: 'Tra mã', exact: true }).last().click()
    const cancel = other.getByRole('button', { name: 'Hủy lượt giữ' })
    await expect(cancel).toBeDisabled()
    await other.getByLabel('Mã bí mật').fill(token)
    await cancel.click()
    await other.getByRole('button', { name: 'Bấm lần nữa để hủy' }).click()
    await expect(other.getByText('Đã hủy', { exact: true })).toBeVisible()
  } finally {
    await other.close()
  }
})

test('backend cũ thiếu đồng hồ hiện thông báo rõ và giữ nút hủy', async ({ page }) => {
  await openBooking(page)
  await page.route('**/api/holds', async route => {
    const response = await route.fetch()
    const json = await response.json()
    delete json.value.remaining_ms
    await route.fulfill({ response, json })
  })
  await selectOffer(page, '139-24')
  await expect(page.getByText('Máy chủ chưa trả thời gian còn lại. Khởi động lại demo rồi thử lại.')).toBeVisible()
  await page.getByRole('button', { name: 'Tiếp tục' }).click()
  await expect(page.getByRole('button', { name: 'Xác nhận vé' })).toBeDisabled()
  await page.getByRole('button', { name: 'Hủy lượt giữ', exact: true }).click()
  await page.getByRole('button', { name: 'Bấm lần nữa để hủy' }).click()
  await expect(page.getByRole('heading', { name: 'Danh sách vé' })).toBeVisible()
})

test('tải lại vẫn giữ bộ lọc lịch thi đấu và tab thống kê', async ({ page }) => {
  await page.goto('/lich-thi-dau')
  await page.getByLabel('Sắp xếp theo ngày').selectOption('newest')
  await page.getByLabel('Tìm đội tuyển hoặc sân').fill('Argentina')
  await page.reload()
  await expect(page.getByLabel('Sắp xếp theo ngày')).toHaveValue('newest')
  await expect(page.getByLabel('Tìm đội tuyển hoặc sân')).toHaveValue('Argentina')

  await page.goto('/thong-ke/giai-dau')
  await page.getByRole('button', { name: 'Kiến tạo', exact: true }).click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Kiến tạo', exact: true })).toHaveAttribute('aria-pressed', 'true')
})

test('hướng dẫn đặt vé theo đúng luồng thay vì liệt kê ghế', async ({ page }) => {
  await openBooking(page)
  await page.getByRole('button', { name: 'Mở trợ lý vé' }).click()
  const chat = page.getByRole('dialog')
  await chat.getByRole('button', { name: 'Cách đặt vé', exact: true }).click()
  const steps = chat.locator('.u086-guide li')
  await expect(steps).toHaveCount(5)
  await expect(steps.nth(0)).toContainText('Chọn trận đấu')
  await expect(steps.nth(1)).toContainText('Chọn chỗ ngồi')
  await expect(steps.nth(3)).toContainText('Xác nhận vé')
  await expect(chat.locator('.u215-options')).toHaveCount(0)
  await chat.getByLabel('Câu hỏi về vé').fill('xin chào bạn có thể hướng dẫn mình đặt vé ko')
  await chat.getByRole('button', { name: 'Gửi câu hỏi' }).click()
  await expect(steps).toHaveCount(10)
})
