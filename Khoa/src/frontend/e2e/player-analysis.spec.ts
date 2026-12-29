// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Kiểm thử phân tích cầu thủ với dữ liệu FIFA mẫu

import { expect, test, type Page } from '@playwright/test'

const firstPlayer = 'Tiền đạo Mẫu 1'
const secondPlayer = 'Tiền đạo Mẫu 2'

function playerButton(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}

function analysisPanel(page: Page) {
  return page.getByRole('complementary', { name: 'Phân tích cầu thủ' })
}

test.beforeEach(async ({ page }) => {
  await page.goto('/thong-ke/cau-thu')
})

test('mới vào hiện mạng nhện trung bình và đổi trục khi chọn thủ môn', async ({ page }) => {
  const panel = analysisPanel(page)
  await expect(panel.getByRole('heading', { name: 'Trung bình toàn giải' })).toBeVisible()
  await expect(panel.getByRole('img', { name: /Mạng nhện 8 chỉ số/ })).toBeVisible()
  await expect(panel.getByRole('rowheader', { name: 'Bàn kỳ vọng (xG)', exact: true })).toHaveCount(1)

  await panel.getByRole('button', { name: 'Thủ môn', exact: true }).click()
  await expect(panel.getByRole('img', { name: /Mạng nhện 6 chỉ số, Thủ môn/ })).toBeVisible()
  await expect(panel.getByRole('rowheader', { name: 'Cứu thua', exact: true })).toHaveCount(1)
  await expect(panel.getByRole('rowheader', { name: 'Bàn kỳ vọng (xG)', exact: true })).toHaveCount(0)
})

test('di chuột hoặc dùng Tab mở thẻ và giữ khung trung bình', async ({ page }) => {
  const panel = analysisPanel(page)
  const card = page.getByRole('note')
  await page.getByRole('rowheader', { name: /Tiền đạo Mẫu 1/ }).hover()
  for (const text of [firstPlayer, 'Đội Mẫu A', 'Tiền đạo, số 1, 26 tuổi', '3 trận, 270 phút',
    'Cú sút', '9', 'Bấm để xem phân tích']) {
    await expect(card.getByText(text, { exact: true })).toBeVisible()
  }
  await expect(panel.getByRole('heading', { name: 'Trung bình toàn giải' })).toBeVisible()
  await expect(page).toHaveURL(/\/thong-ke\/cau-thu$/)
  await page.getByRole('searchbox', { name: 'Tìm cầu thủ' }).hover()
  await expect(card).toHaveCount(0)

  await page.getByRole('button', { name: 'Số phút thi đấu', exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(playerButton(page, firstPlayer)).toBeFocused()
  await expect(card.getByText(firstPlayer, { exact: true })).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(card).toHaveCount(0)
  await expect(panel.getByRole('heading', { name: firstPlayer, exact: true })).toBeVisible()
})

test('giữ cầu thủ khi đổi tab, sang trang hai và tải lại, Escape bỏ chọn', async ({ page }) => {
  const heading = analysisPanel(page).getByRole('heading', { name: firstPlayer, exact: true })
  await playerButton(page, firstPlayer).click()
  await expect(heading).toBeVisible()
  await expect(page).toHaveURL(/[?&]cauthu=mau-forward-1\b/)

  await page.getByRole('tab', { name: 'Tấn công', exact: true }).click()
  await expect(heading).toBeVisible()
  await page.getByRole('button', { name: 'Trang sau' }).click()
  await expect(page.getByRole('navigation', { name: 'Phân trang thống kê' })).toContainText('2/2')
  await expect(heading).toBeVisible()
  await expect(page).toHaveURL(/[?&]cauthu=mau-forward-1\b/)

  await page.reload()
  await expect(heading).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(analysisPanel(page).getByRole('heading', { name: 'Trung bình toàn giải' })).toBeVisible()
  await expect(page).not.toHaveURL(/[?&]cauthu=/)
})

test('hiện cầu thủ bấm sau dù phản hồi của người bấm trước đến muộn', async ({ page }) => {
  let release = () => {}
  const delay = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/statistics/players/mau-forward-1', async route => {
    const response = await route.fetch()
    await delay
    await route.fulfill({ response })
  })
  const firstRequest = page.waitForRequest('**/api/statistics/players/mau-forward-1')
  const heading = analysisPanel(page).getByRole('heading', { name: secondPlayer, exact: true })
  try {
    await playerButton(page, firstPlayer).click()
    await firstRequest
    await playerButton(page, secondPlayer).click()
    await expect(heading).toBeVisible()
  } finally {
    release()
    await page.unrouteAll({ behavior: 'wait' })
  }
  await expect(heading).toBeVisible()
  await expect(page).toHaveURL(/[?&]cauthu=mau-forward-2\b/)
})

test('hiện đúng thông báo và không xếp hạng người đá 0, 40 hoặc 120 phút', async ({ page }) => {
  const panel = analysisPanel(page)
  for (const [name, message, hasRadar] of [
    ['Thủ môn Mẫu 4', 'Chưa ra sân ở giải này.', false],
    ['Hậu vệ Mẫu 4', 'Chỉ đá 40 phút, chưa đủ để so sánh.', false],
    ['Tiền vệ Mẫu 4', 'Mới đá 120 phút, số liệu dễ dao động.', true],
  ] as const) {
    await page.getByRole('searchbox', { name: 'Tìm cầu thủ' }).fill(name)
    await playerButton(page, name).click()
    await expect(panel.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(panel.getByText(message, { exact: true })).toBeVisible()
    await expect(panel.getByText(/^(Cao hơn \d+%|Cao nhất$|Nhóm thấp nhất$)/)).toHaveCount(0)
    await expect(panel.getByRole('img', { name: /Mạng nhện/ })).toHaveCount(hasRadar ? 1 : 0)
  }
})

test.describe('màn hình cảm ứng', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('thu gọn trung bình, mở bảng trượt khi chạm và bỏ chọn khi đóng', async ({ page }) => {
    await expect(page.locator('summary').filter({ hasText: 'Trung bình toàn giải' })).toBeVisible()
    await expect(page.getByRole('img', { name: /Mạng nhện/ })).toBeHidden()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)

    await playerButton(page, firstPlayer).tap()
    const sheet = page.getByRole('dialog', { name: 'Phân tích cầu thủ' })
    await expect(sheet.getByRole('heading', { name: firstPlayer, exact: true })).toBeVisible()
    await expect(page.getByRole('note')).toHaveCount(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)

    await sheet.getByRole('button', { name: 'Về trung bình giải' }).tap()
    await expect(sheet).toHaveCount(0)
    await expect(playerButton(page, firstPlayer)).toHaveAttribute('aria-pressed', 'false')
    await expect(page).not.toHaveURL(/[?&]cauthu=/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  })
})
