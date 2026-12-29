/*
 * Tác giả: Phạm Đức Khoa
 * Id: 24149170
 * Lần truy cập cuối: 29/12/2026
 * Nội dung: Quay CDP, vẽ con trỏ và lấy mẫu khung hình theo thời gian.
 */

import { writeFileSync } from 'node:fs'
import { link, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

export const fps = 30
export const now = () => performance.timeOrigin + performance.now()
export const until = async time => {
  while (time > now()) await sleep(time - now())
}

function installCursor() {
  localStorage.setItem('dsa-ticket-theme', 'light')
  document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style')
    style.textContent = `
      html, html * { cursor: none !important; }
      .hold-extra > div:first-child, .hold-token, .account-link, .toolbar-account {
        display: none !important;
      }
      main:has(.ticket-lookup-layout) { min-height: 100vh; background: var(--backdrop-base); }
      #demo-cursor { position: fixed; inset: 0 auto auto 0; z-index: 2147483647;
        pointer-events: none; transform: translate(1140px, 105px); }
      #demo-cursor svg { position: absolute; left: -3px; top: -3px;
        width: 25px; height: 30px; filter: drop-shadow(0 1px 2px #0007); }
      #demo-cursor i { position: absolute; left: -15px; top: -15px; width: 30px;
        height: 30px; border: 2px solid #0086df; border-radius: 50%; opacity: 0; }
    `
    document.head.append(style)
    const cursor = document.createElement('div')
    cursor.id = 'demo-cursor'
    cursor.setAttribute('aria-hidden', 'true')
    cursor.innerHTML = '<i></i><svg viewBox="0 0 25 30"><path d="M3 3v20l5-5 4 8 4-2-4-8h8z" fill="#15334e" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>'
    document.body.append(cursor)
    document.addEventListener('pointermove', event => {
      cursor.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`
    }, true)
    document.addEventListener('pointerdown', () => {
      cursor.firstElementChild.animate(
        [{ opacity: 0.95, transform: 'scale(.45)' }, { opacity: 0, transform: 'scale(1.8)' }],
        { duration: 500, easing: 'ease-out' },
      )
    }, true)
  }, { once: true })
}

export async function openPage(browser) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5,
    colorScheme: 'light', locale: 'vi-VN', reducedMotion: 'reduce',
  })
  await context.addInitScript(installCursor)
  context.setDefaultTimeout(3500)
  return context.newPage()
}

export class Actions {
  constructor(page) {
    this.page = page
    this.point = [1140, 105]
  }

  async move(x, y) {
    const [fromX, fromY] = this.point
    const steps = 18
    const start = now()
    for (let step = 1; step <= steps; step++) {
      await until(start + step * 17)
      const eased = (1 - Math.cos(Math.PI * step / steps)) / 2
      await this.page.mouse.move(fromX + (x - fromX) * eased, fromY + (y - fromY) * eased)
    }
    this.point = [x, y]
  }

  async hover(locator) {
    await locator.waitFor({ state: 'visible' })
    const box = await locator.boundingBox()
    if (box.y < 0 || box.y + box.height > 800 || !(await locator.evaluate(node => {
      const rect = node.getBoundingClientRect()
      return node.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))
    }))) await locator.scrollIntoViewIfNeeded()
    const { x, y, width, height } = await locator.boundingBox()
    await this.move(x + width / 2, y + height / 2)
  }

  async click(locator, onClick) {
    // Kiểm tra phần tử có thể bấm trước khi gửi sự kiện chuột thật.
    await this.hover(locator)
    await locator.click({ trial: true })
    await this.page.mouse.down()
    await sleep(55)
    onClick?.()
    await this.page.mouse.up()
  }

  async type(locator, value, replace = false) {
    await this.click(locator)
    if (replace) await this.page.keyboard.press('ControlOrMeta+A')
    const pauses = [96, 132, 83, 157, 111, 92]
    for (const [index, character] of [...String(value)].entries()) {
      await sleep(pauses[index % pauses.length])
      await this.page.keyboard.insertText(character)
    }
  }

  async scroll(amount) {
    await this.move(1084, 610)
    await this.page.evaluate(top => window.scrollBy({ top, behavior: 'smooth' }), amount)
  }
}

export async function startCapture(page, directory) {
  await mkdir(directory)
  await page.bringToFront()
  const session = await page.context().newCDPSession(page)
  const frames = []
  let failure
  let firstFrame
  const ready = new Promise(resolve => { firstFrame = resolve })
  session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    void session.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    if (failure) return
    try {
      if (!Number.isFinite(metadata.timestamp)) throw new Error('CDP thiếu timestamp.')
      const file = join(directory, `${frames.length}.jpg`)
      writeFileSync(file, Buffer.from(data, 'base64'))
      frames.push({ time: metadata.timestamp * 1000, file })
      firstFrame()
    } catch (error) {
      failure = error
      firstFrame()
    }
  })
  await session.send('Page.startScreencast', { format: 'jpeg', quality: 95,
    maxWidth: 1920, maxHeight: 1200, everyNthFrame: 1 })
  await Promise.race([ready, sleep(3500, undefined, { ref: false }).then(() => {
    throw new Error('CDP không gửi khung hình.')
  })])
  if (failure) throw failure
  return {
    frames,
    gaps: [],
    async stop() {
      await session.send('Page.stopScreencast')
      await session.detach()
      if (failure) throw failure
      frames.sort((a, b) => a.time - b.time)
    },
  }
}

export async function sample(clip, directory, previous) {
  await mkdir(directory)
  const { frames, gaps } = clip.capture
  if (frames[0].time > clip.start) throw new Error(`${clip.id}: thiếu khung hình mở đầu.`)
  let next = 0
  let selected
  const total = clip.duration * fps
  for (let index = 0; index < total; index++) {
    const time = clip.start + index * (1000 / fps)
    while (next < frames.length && frames[next].time <= time) {
      const frame = frames[next++]
      if (!gaps.some(([start, end]) => frame.time >= start && frame.time <= end)) selected = frame.file
    }
    // Hai lát cắt trên cùng máy khách chia sẻ đúng một khung tại đường cắt.
    const source = index === 0 && previous?.capture === clip.capture ? previous.lastFrame : selected
    await link(source, join(directory, `${String(index).padStart(5, '0')}.jpg`))
    clip.lastFrame = source
  }
}
