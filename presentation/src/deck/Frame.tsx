/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Nhận diện HCMUTE, vạch tiến độ, thanh điều khiển, cột ghi chú và mục lục.
*/
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { cues, slides, total, type Cue } from '../slides/plan'
import { notes } from '../slides/notes'
import { readEdits, writeEdit } from './noteEdits'
import { notesWidth, toggleFullscreen, type Deck } from './useDeck'

export function Brand({ cue }: { cue: Cue }) {
  const logo = cue.slide.theme ? 'nen-xanh' : 'nen-trang'
  return <>
    {cue.page === 1 && <svg width="0" height="0" aria-hidden="true">
      <filter id="cover-lockup" colorInterpolationFilters="sRGB">
        <feComponentTransfer>
          <feFuncR type="linear" slope="1.036585" intercept="-0.036585" />
          <feFuncG type="linear" slope="1.006" intercept="-0.006" />
          <feFuncB type="linear" slope="0.971014" intercept="0.028986" />
        </feComponentTransfer>
      </filter>
    </svg>}
    <img className="brand" src={`/brand/lockup-${logo}.png`} alt="Trường Đại học Công nghệ Kỹ thuật TP. Hồ Chí Minh" />
    <img className="pattern" src={`/brand/hoa-van-goc-${cue.slide.theme ? 'bia' : 'nen-trang'}.png`} alt="" />
  </>
}

export function Footer({ cue }: { cue: Cue }) {
  return <footer>
    <svg viewBox="0 0 1920 60" aria-hidden="true">
      <path fill="var(--red)" d="M1760 1H1920V60H1760Z" />
      <path fill="var(--blue)" stroke="var(--white)" strokeWidth="6" d="M-5 -2H1758A62 62 0 0 1 1820 60V66H-5Z" />
    </svg>
    <Progress page={cue.page} />
    <b>{cue.page}</b>
  </footer>
}

export function Ball({ style }: { style?: CSSProperties }) {
  return <svg viewBox="0 0 48 48" style={style}>
    <circle cx="24" cy="24" r="23" fill="var(--white)" />
    <path fill="var(--bar)" d="M24.0 15.6L32.0 21.4L28.9 30.8L19.1 30.8L16.0 21.4ZM24.0 8.2L31.7 6.6L31.9 2.4L24.0 1.0L16.1 2.4L16.3 6.6ZM39.0 19.1L42.9 26.0L47.0 24.8L45.9 16.9L42.1 9.8L38.1 11.3ZM33.3 36.8L28.0 42.6L30.3 46.1L37.5 42.6L43.1 36.9L40.5 33.5ZM14.7 36.8L7.5 33.5L4.9 36.9L10.5 42.6L17.7 46.1L20.0 42.6ZM9.0 19.1L9.9 11.3L5.9 9.8L2.1 16.9L1.0 24.8L5.1 26.0Z" />
    <path fill="none" stroke="var(--bar)" strokeWidth="1.8" d="M24.0 16.0L24.0 8.0M31.6 21.5L39.2 19.1M28.7 30.5L33.4 36.9M19.3 30.5L14.6 36.9M16.4 21.5L8.8 19.1M31.7 6.6L38.1 11.3M42.9 26.0L40.5 33.5M28.0 42.6L20.0 42.6M7.5 33.5L5.1 26.0M9.9 11.3L16.3 6.6" />
    <circle cx="24" cy="24" r="22.8" fill="none" stroke="var(--bar)" strokeWidth="2" />
  </svg>
}

// Vạch dừng trước góc đỏ để quả bóng không đè số trang ở slide cuối.
const track = 1740
const radius = 21
function Progress({ page }: { page: number }) {
  const x = track * page / slides.length
  return <div className="progress" role="progressbar" aria-label="Tiến độ bài trình bày"
    aria-valuemin={0} aria-valuemax={slides.length} aria-valuenow={page} style={{ width: track }}>
    <i style={{ transform: `scaleX(${page / slides.length})` }} />
    <span style={{ transform: `translateX(${x - radius * 2}px)` }}>
      {/* Góc quay bằng quãng đường chia bán kính, nên bóng lăn mà không trượt. */}
      <Ball style={{ transform: `rotate(${x / radius}rad)` }} />
    </span>
  </div>
}

export function Taskbar({ deck }: { deck: Deck }) {
  const { cue, state, send } = deck
  useEffect(() => {
    let timer: number
    const wake = () => {
      clearTimeout(timer)
      document.body.classList.remove('idle')
      timer = window.setTimeout(() => document.body.classList.add('idle'), 2500)
    }
    wake()
    window.addEventListener('pointermove', wake)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pointermove', wake)
    }
  }, [])

  function control(label: string, icon: string, run: () => void, active?: boolean, text?: string) {
    return <button aria-label={label} aria-pressed={active} data-tip={label}
      onMouseDown={event => event.preventDefault()} onClick={run}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
      {text && <b>{text}</b>}
    </button>
  }
  return <div className="hotzone">
    <nav className="taskbar" aria-label="Điều khiển trình chiếu">
      {control('Lùi một bước (←)', 'M15 5l-7 7 7 7', () => send('prev'))}
      {control('Tới một bước (→)', 'M9 5l7 7-7 7', () => send('next'))}
      {control('Danh sách slide (G)', 'M3 5h18M3 12h18M3 19h18', () => send('menu'),
        undefined, `${cue.page}/${slides.length}`)}
      <span>Bước <b>{cue.step}/{cue.slide.steps.length}</b></span>
      {control(state.paused ? 'Tiếp tục (P)' : 'Tạm dừng (P)', state.paused ? 'M6 4L20 12L6 20Z' :
        'M8 4v16M16 4v16', () => send('pause'), state.paused)}
      {control(state.auto ? 'Tắt tự chạy (A)' : 'Tự chạy (A)',
        'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M10 8l6 4-6 4Z', () => send('auto'), state.auto)}
      {control(state.short ? 'Xem đủ bài (D)' : 'Bản 3 phút (D)', 'M12 6a8 8 0 1 0 .01 0M9 2h6M12 14l3-4',
        () => send('short'), state.short, '3′')}
      {state.reduced && cue.clip && control(state.playMedia ? 'Xem ảnh cuối' : 'Phát clip',
        'M2 5h20v14H2ZM10 9l5 3-5 3Z', () => send('media'), state.playMedia)}
      {control(state.notes ? 'Đóng ghi chú (N)' : 'Ghi chú (N)', 'M5 3h14v18H5ZM9 8h6M9 12h6M9 16h3',
        () => send('notes'), state.notes)}
      {control('Toàn màn hình (F)', 'M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5', toggleFullscreen)}
    </nav>
  </div>
}

export function Notes({ deck: { cue, send } }: { deck: Deck }) {
  const current = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => { current.current?.scrollIntoView({ block: 'nearest' }) }, [cue])
  const steps = cues.filter(c => c.page === cue.page)
  const [editing, setEditing] = useState(false)
  const [edits, setEdits] = useState(readEdits)
  const original = (c: Cue) => notes[c.page - 1][c.step - 1]
  const change = (c: Cue, text?: string) => setEdits(writeEdit(c.hash, text === original(c) ? undefined : text))
  return <aside className="notes" aria-label="Ghi chú" style={{ width: notesWidth() }}>
    <header>
      <p>Slide {cue.page}, tổng <b>{total(steps)}</b> giây</p>
      <h2>{cue.slide.title}</h2>
      <p>Phụ trách: <strong>{cue.slide.speaker}</strong></p>
      <button className="note-action" aria-pressed={editing} onClick={event => { event.currentTarget.blur(); setEditing(!editing) }}>
        {editing ? 'Xong' : 'Chỉnh sửa'}</button>
    </header>
    {editing ? <div>{steps.map(c => <div key={c.hash} className="note-edit">
      <label htmlFor={c.hash}>Bước {c.step}<b>{c.duration} giây</b></label>
      <textarea id={c.hash} value={edits[c.hash] ?? original(c)} onChange={event => change(c, event.target.value)} />
      {edits[c.hash] !== undefined && <button className="note-action" onClick={() => change(c)}>Về bản gốc</button>}
    </div>)}</div>
    : <div>{steps.map(c => <button key={c.step} ref={c === cue ? current : undefined}
      aria-current={c === cue ? 'step' : undefined}
      onMouseDown={event => event.preventDefault()} onClick={() => send(cues.indexOf(c))}>
      <span>Bước {c.step}<b>{c.duration} giây</b></span>
      {edits[c.hash] ?? original(c)}
    </button>)}</div>}
  </aside>
}

export function Menu({ deck }: { deck: Deck }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    ref.current!.showModal()
    ref.current!.querySelector<HTMLButtonElement>('[aria-current]')?.focus()
  }, [])
  return <dialog ref={ref} onCancel={() => deck.send('menu')} aria-label="Danh sách slide"
    onClick={e => e.stopPropagation()}>
    <div className="menu-head"><h2>Danh sách slide</h2>
      <button onClick={() => deck.send('short')}>{deck.state.short ? 'Xem đủ bài' : 'Bản 3 phút'} (D)</button>
      <button onClick={() => deck.send('menu')}>Đóng (G)</button>
    </div>
    {slides.map((slide, i) => <button key={slide.title} className="option"
      aria-current={deck.cue.slide === slide ? 'step' : undefined}
      onClick={() => deck.send(cues.findIndex(c => c.slide === slide))}>
      <b>{i + 1}</b><span>{slide.title}</span><span>{slide.speaker}</span>
      <b>{total(cues.filter(c => c.slide === slide))} s</b>
    </button>)}
    <p>← → Đổi bước　 A Tự chạy　 P Tạm dừng　 N Ghi chú　 F Toàn màn hình　 1 đến 9 Nhảy slide</p>
  </dialog>
}
