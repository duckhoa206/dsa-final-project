// Lucian UX/UI Prompt #444 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#444
// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 20/12/2026
// Nội dung: Tiến trình đặt vé theo trạng thái giữ vé

import { Fragment, useLayoutEffect, useRef } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import './BookingSteps.css'

const steps = ['Chọn trận', 'Chọn vé', 'Xác nhận', 'Hoàn tất']

export function BookingSteps({ current, reachable, onStep }: {
  current: number
  reachable: number
  onStep: (index: number) => void
}) {
  const before = useRef(current)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  useLayoutEffect(() => { before.current = current }, [current])

  function move(event: KeyboardEvent<HTMLOListElement>) {
    const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (!direction) return
    event.preventDefault()
    const from = buttons.current.indexOf(event.target as HTMLButtonElement)
    const next = Math.max(0, Math.min(reachable, (from < 0 ? current : from) + direction))
    onStep(next)
    buttons.current[next]?.focus({ preventScroll: true })
  }

  return <div className="u444">
    <ol className="u444-st" aria-label="Tiến trình đặt vé" onKeyDown={move}>
      {steps.map((label, index) => {
        const done = index < current
        const active = index === current
        const prior = before.current
        const lineIndex = index - 1
        const progress = lineIndex < current
        const delay = progress && lineIndex >= prior ? (lineIndex - prior) * .26
          : !progress && lineIndex < prior ? (prior - 1 - lineIndex) * .26 * .6 : 0
        return <Fragment key={label}>
          {index > 0 && <li aria-hidden="true" className={`u444-ln${progress ? ' is-on' : ''}`}
            style={{ left: `calc(${lineIndex * 25 + 12.5}% + 22px)`, '--d': `${delay}s` } as CSSProperties}><i /></li>}
          <li aria-current={active ? 'step' : undefined} className={`u444-s${done ? ' is-done' : active ? ' is-cur' : ''}`}
            style={{ '--d': `${done && index >= prior ? (index - prior + 1) * .26 : 0}s` } as CSSProperties}>
            <button ref={element => { buttons.current[index] = element }} type="button" className="u444-dot"
              aria-label={label + (done ? ', đã qua' : active ? ', bước hiện tại' : '')}
              disabled={index > reachable} tabIndex={active ? 0 : -1} onClick={() => onStep(index)}>
              <b>{index + 1}</b><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4 4 9-9.5" /></svg>
            </button>
            <span aria-hidden="true">{label}</span>
          </li>
        </Fragment>
      })}
    </ol>
    <p className="u444-live" role="status">{steps[current]}</p>
  </div>
}
