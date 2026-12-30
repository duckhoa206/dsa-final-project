/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Đồng bộ hình bảng băm, heap và hàng chờ với thời gian phát của clip A1–B6.
*/
import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { gsap } from 'gsap'
import type { Cue, ClipId } from '../slides/plan'
import '../demo.css'

type Id = Exclude<ClipId, 'C0'>
type RecordItem = { id: number; bucket: number; name: string; zone: number; status: string }
type Frame = {
  count: number
  records: RecordItem[]
  heap: [number, number][]
  queue: number[]
  query?: { id: number; bucket: number; found: boolean }
}
type Trace = Record<Id | 'B0' | 'Binh', Frame>
type Focus = 'hash' | 'heap' | 'queue'
type Beat = [time: number, frame: keyof Trace, focus: Focus[], selected?: number]
type Script = { title: string; requirement: string; beats: Beat[] }
const data: Promise<Trace> = fetch('/trace/demo.json').then(r => r.json())

// Mốc tính từ khung đầu của từng MP4, không tính 6 giây vào cảnh.
// B3: cancel() cấp luôn cho Bình. Dũng còn khoảng 9 giây ở cuối B2.
const scripts: Record<Id, Script> = {
  A1: { title: 'Chọn trận có bán vé', requirement: 'R1', beats: [[0, 'A1', []]] },
  A2: { title: 'Giữ vé khu 124', requirement: 'R1 / R2', beats: [
    [0, 'A1', []], [1.5, 'A2', ['hash', 'heap'], 1],
  ] },
  A3: { title: 'Xác nhận vé', requirement: 'R1 / R2', beats: [
    [0, 'A2', ['heap'], 1], [3.6, 'A3', ['hash', 'heap'], 1],
  ] },
  A4: { title: 'Tra lại mã #1', requirement: 'R1', beats: [
    [0, 'A3', ['hash']], [4.4, 'A4', ['hash'], 1],
  ] },
  A5: { title: 'Tra mã 999999', requirement: 'R1', beats: [
    [0, 'A3', ['hash']], [3.9, 'A5', ['hash']],
  ] },
  B1: { title: 'Đăng ký chờ', requirement: 'R4', beats: [
    [0, 'B0', ['queue']], [5.2, 'Binh', ['hash', 'queue'], 3], [5.95, 'B1', ['hash', 'queue'], 4],
  ] },
  B2: { title: 'Xem lượt sắp hết hạn', requirement: 'R2', beats: [
    [0, 'B1', ['queue']], [1.2, 'B2', ['heap'], 1],
  ] },
  B3: { title: 'Hủy lượt giữ', requirement: 'R3', beats: [
    [0, 'B2', ['heap']], [1.2, 'B2', ['hash', 'heap'], 2],
    [3.1, 'B3', ['hash', 'heap', 'queue'], 2], [4.3, 'B3', ['queue', 'heap'], 3],
    [9, 'B4', ['heap'], 3],
  ] },
  B4: { title: 'Nhận vé với mã cũ', requirement: 'R4', beats: [
    [0, 'B4', ['heap', 'queue'], 3], [4.9, 'B4', ['hash', 'heap'], 3],
  ] },
  B5: { title: 'Để vé hết hạn', requirement: 'R2 / R4', beats: [
    [0, 'B4', ['heap'], 3], [11.2, 'B5', ['heap', 'queue'], 4],
  ] },
  B6: { title: 'Tra lại mã của An', requirement: 'R1', beats: [
    [0, 'B5', ['hash']], [3.2, 'B6', ['hash'], 2],
  ] },
}

function numbers(value: string) {
  return value.split(/(#?\d+)/).map((s, i) => i % 2 ? <b key={i}>{s}</b> : s)
}

type Props = { cue: Cue; reduced: boolean; screen: RefObject<HTMLVideoElement | null> }
export function Demo({ cue, reduced, screen }: Props) {
  const [trace, setTrace] = useState<Trace>()
  const [missing, setMissing] = useState(false)
  useLayoutEffect(() => { data.then(setTrace).catch(() => setMissing(true)) }, [])
  const id = cue.clip as Id
  const script = scripts[id]
  return <section className="demo" data-side={cue.page === 10 ? 'right' : 'left'}>
    <h1>{numbers(cue.slide.title)}</h1>
    <div className="demo-action">
      <b>{id}</b>
      {cue.page === 10 && <span className="machine">Máy của {id === 'B3' ? 'An' : 'Bình'}</span>}
      <strong>{numbers(script.title)}</strong>
      <span className="clock-note">Đồng hồ đã tăng tốc</span>
    </div>
    <aside className="core">
      <header><h2>Bên trong lõi</h2><b>{script.requirement}</b></header>
      {trace && <Diagram {...{ trace, id, reduced, screen }} />}
      {missing && <p>Chưa tải được dữ liệu lõi.</p>}
    </aside>
  </section>
}

// Chỉ trích các ô 5–14 trong 16 ô, giữ cả ô trống khi tra trượt.
const buckets = Array.from({ length: 10 }, (_, i) => i + 5)
const cellX = (bucket: number) => 53 + (bucket - buckets[0]) * 54
const root = { x: 334, y: 333 }
const child = { x: 164, y: 414 }
function place(frame: Frame, id: number) {
  const index = frame.heap.findIndex(pair => pair[1] === id)
  if (index >= 0) return index === 0 ? root : child
  const slot = frame.queue.indexOf(id)
  if (slot >= 0) return { x: 186 + slot * 212, y: 624 }
}
function translate({ x, y }: { x: number; y: number }) {
  return `translate(${x} ${y})`
}

function animate(svg: SVGSVGElement, beats: Beat[], trace: Trace) {
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut', duration: 0.56 } })
  const first = trace[beats[0][1]]
  const pointer = svg.querySelector('.pointer')!
  const captions = svg.querySelectorAll('.crossing')
  // Đang tạm dừng thì GSAP bỏ qua lệnh set, trừ khi yêu cầu vẽ ngay.
  const immediateRender = true
  gsap.set(captions, { opacity: 1, immediateRender })
  gsap.set(pointer, { opacity: 0, immediateRender })
  for (const [at, key] of beats) {
    const query = trace[key].query
    if (!query || key === 'B3') continue
    const x = cellX(query.bucket)
    tl.fromTo(pointer, { attr: { transform: translate({ x, y: 34 }) }, opacity: 0 },
      { attr: { transform: translate({ x, y: 69 }) }, opacity: 1, duration: 0.35, ease: 'power2.out' }, at)
  }
  for (const node of svg.querySelectorAll<SVGGElement>('[data-ticket]')) {
    const id = Number(node.dataset.ticket)
    const hash = node.dataset.kind === 'hash'
    function position(frame: Frame) {
      if (!hash) return place(frame, id)
      const record = frame.records.find(r => r.id === id)
      if (record) return { x: cellX(record.bucket), y: 102 }
    }
    let from = position(first)
    gsap.set(node, { immediateRender, opacity: from ? 1 : 0, attr: { transform: translate(from ?? root) } })
    for (const [at, key] of beats.slice(1)) {
      const to = position(trace[key])
      if (from && !to) {
        tl.to(node, { opacity: 0, attr: { transform: translate({ x: from.x + 82, y: from.y - 26 }) },
          duration: 0.34, ease: 'power1.in' }, at)
      } else if (!from && to) {
        const start = hash || to.y === root.y ? { ...to, y: to.y - 34 } : { ...to, x: 505 }
        tl.set(node, { attr: { transform: translate(start) } }, at)
          .to(node, { opacity: 1, duration: 0.18 }, at)
          .to(node, { attr: { transform: translate(to) }, ease: 'power2.out' }, at)
      } else if (from && to && (from.x !== to.x || from.y !== to.y)) {
        // Mã cũ rời đầu hàng, tới vị trí vừa trống trong heap.
        const promoted = from.y === 624 && to.y !== from.y
        if (promoted) {
          // Chừa lối đi trước khi đưa mã từ đầu hàng lên cây.
          tl.to(captions, { opacity: 0, duration: 0.14 }, at + 0.12)
            .to(node, { attr: { transform: translate({ x: 98, y: 624 }) }, duration: 0.24 }, at)
            .to(node, { attr: { transform: translate(to) }, duration: 0.68 }, at + 0.24)
            .to(captions, { opacity: 1, duration: 0.16 }, at + 0.82)
        } else {
          tl.to(node, { attr: { transform: translate(to) }, duration: 0.52 }, at + 0.34)
        }
      }
      from = to
    }
  }
  return tl
}

function describe(frame: Frame, key: keyof Trace, id: Id, selected?: number) {
  const { records, query, heap, queue } = frame
  const target = records.find(r => r.id === (id === 'B3' ? 2 : selected))
  const head = records.find(r => r.id === heap[0]?.[1])
  let hash = records.length ? `${records.length} mã trong bảng.` : 'Chưa có mã.'
  if (target) hash = `#${target.id} ở khu ${target.zone} ${target.status.toLocaleLowerCase('vi')}.`
  if (target && id[0] === 'B') hash = `${target.name} #${target.id} ${target.status.toLocaleLowerCase('vi')} ở khu ${target.zone}.`
  if (query && !query.found) hash = `Ô ${query.bucket} trống, không tìm thấy mã.`
  let tree = head ? 'Dũng #1 hết hạn trước An #2.' : 'Chưa có hạn.'
  if (key === 'A2') tree = `Giữ vé trong ${heap[0][0]} giây.`
  if (key === 'A3' || key === 'A4' || key === 'A5') tree = 'Đã gỡ hạn của #1.'
  if (id === 'B3' && key === 'B2') tree = 'An ở nút con, dưới Dũng.'
  if (key === 'B3') tree = 'Gỡ An, giữ Dũng ở đỉnh.'
  if (key === 'B4') tree = id === 'B3' ? 'Dũng hết hạn, Bình lên đỉnh.' : 'Bình giữ vé với mã #3.'
  if (head?.id === 4) tree = 'Chi giữ vé với mã #4.'
  let line = queue.length ? (queue[0] === 3 ? 'Bình đứng đầu hàng.' : 'Chi đứng đầu hàng.') : 'Không có người chờ.'
  if (queue.length === 2) line = 'Bình đến trước Chi.'
  if (key === 'B5' && id === 'B5') line = 'Bình hết hạn, Chi nhận vé.'
  return { hash, tree, line }
}

function note(text: string) {
  return text.split(/(#?\d+)/).map((word, i) => i % 2 ? <tspan key={i}>{word}</tspan> : word)
}

function Diagram({ trace, id, reduced, screen }: Omit<Props, 'cue'> & { trace: Trace; id: Id }) {
  const svg = useRef<SVGSVGElement>(null)
  const { beats } = scripts[id]
  const [beat, setBeat] = useState(beats[0])
  const [, key, focus, selected] = beats.includes(beat) ? beat : beats[0]
  const frame = trace[key]
  const notes = describe(frame, key, id, selected)
  const lookup = id === 'B3' ? undefined : frame.query
  const records = id[0] === 'A' ? trace.A5.records : trace.B6.records

  useLayoutEffect(() => {
    const tl = animate(svg.current!, beats, trace)
    let current: Beat | undefined
    const sync = () => {
      const player = screen.current
      const time = reduced ? Infinity : player?.getAttribute('src') === `/clips/${id}.mp4` ? player.currentTime : 0
      const next = beats.findLast(b => time >= b[0])!
      if (next !== current) { current = next; setBeat(next) }
      tl.time(Math.min(time, tl.duration()))
    }
    sync()
    if (!reduced) gsap.ticker.add(sync)
    return () => { gsap.ticker.remove(sync); tl.kill() }
  }, [beats, id, screen, reduced, trace])

  const tone = (section: Focus) => !focus.length || focus.includes(section) ? 'active' : 'quiet'
  return <svg ref={svg} className="demo-chart" viewBox="0 0 592 740" data-frame={key}
    role="img" aria-label={`Bảng băm. ${notes.hash} Heap. ${notes.tree} Hàng chờ. ${notes.line}`}>
    <g className={tone('hash')}>
      <text className="label" y="42">Bảng băm</text>
      <text x="592" y="42" textAnchor="end" className="unit">
        {lookup ? <>Tra <tspan>#{lookup.id}</tspan> → ô <tspan>{lookup.bucket}</tspan></> : <><tspan>{frame.count}</tspan> ô</>}
      </text>
      <text y="111">…</text><text x="592" y="111" textAnchor="end">…</text>
      {buckets.map(bucket => <g key={bucket} transform={`translate(${cellX(bucket)} 102)`}>
        <rect x="-26" y="-28" width="52" height="56" className={lookup?.bucket === bucket && !lookup.found ? 'miss' : 'cell'} />
        <text className="num" y="62">{bucket}</text>
      </g>)}
      <path className={lookup && !lookup.found ? 'pointer error' : 'pointer'} d="M-12 -15H12L0 0Z" />
      <text className={lookup && !lookup.found ? 'alert' : 'note'} y="209">{note(notes.hash)}</text>
    </g>
    <path className="rule" d="M0 233H592M0 508H592" />
    <g className={tone('heap')}>
      <text className="label" y="277">Min-heap</text>
      <text className="unit" x="592" y="277" textAnchor="end">Hạn tính từ đầu (s) / mã</text>
      <path className="link" d="M334 333L164 414M334 333L504 414" />
      {[root, child, {x: 504, y: 414}].map(pt => <rect key={pt.x} x={pt.x - 81} y={pt.y - 29}
        width="162" height="58" rx="29" className="empty" />)}
      <text y="485" className="note crossing">{note(notes.tree)}</text>
    </g>
    <g className={tone('queue')}>
      <text className="label crossing" y="555">Hàng chờ</text>
      {id[0] === 'B' && <text className="unit" x="592" y="555" textAnchor="end">Khu <tspan>113</tspan></text>}
      <path d="M84 581H496M84 667H496M6 624H72M22 608L6 624L22 640M516 624H582M532 608L516 624L532 640" className="link" />
      <text className="note" y="717">{notes.line}</text>
    </g>
    {records.map(r => <g key={'hash' + r.id} data-ticket={r.id} data-kind="hash"
      className={`ticket ${tone('hash')} ${r.id === (id === 'B3' ? 2 : selected) ? 'picked' : ''}`}>
      <rect x="-26" y="-28" width="52" height="56" />
      <text className="num" y="10">#{r.id}</text>
    </g>)}
    {records.map(r => {
      const due = frame.heap.find(pair => pair[1] === r.id)?.[0]
      const waiting = frame.queue.includes(r.id)
      return <g key={r.id} data-ticket={r.id} data-kind="item"
        className={`ticket ${tone(waiting ? 'queue' : 'heap')} ${r.id === selected ? 'picked' : ''}`}>
        <rect x="-90" y="-30" width="180" height="60" rx={waiting ? 0 : 30} />
        {waiting && <path fill="currentColor" d="M-62 -17a7 7 0 1 1 0 14 7 7 0 0 1 0-14M-75 13a13 13 0 0 1 26 0Z" />}
        <text className="num" x={waiting ? 18 : 0} y="10">{due ? String(due).replace('.', ',') + '/' : waiting ? <tspan className="person">{r.name} </tspan> : ''}#{r.id}</text>
      </g>
    })}
  </svg>
}
