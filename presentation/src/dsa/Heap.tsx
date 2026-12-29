/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Phát lại trace ExpiryIndex. Từng cặp (hạn, mã) dùng chung một nhịp cho cả cây và mảng.
*/
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'

type Frame = {
  op: 'start' | 'find' | 'swap' | 'pop_back' | 'sift' | 'peek' | 'pop'
  heap: [number, number][]
  active: number[]
  note: string
}
let trace: Promise<Frame[]> | undefined
function loadTrace() {
  return trace ??= fetch('/trace/heap.json').then(r => r.json()).then(data => data.frames)
}

export function Heap({ step, reduced }: { step: number; reduced: boolean }) {
  const [frames, setFrames] = useState<Frame[]>()
  useEffect(() => {
    loadTrace().then(setFrames).catch(() => { trace = undefined; setFrames([]) })
  }, [])
  if (!frames) return null
  if (!frames.length) return <p>Chưa có dữ liệu heap.</p>
  const due = frames.findIndex(f => f.op === 'peek')
  const first = step === 3 ? due : step - 1
  const last = step === 1 ? 0 : step === 2 ? due - 1 : frames.length - 1
  return <Replay key={String(reduced)} {...{ step, reduced, frames, first, last }} />
}

const cell = 158
const width = cell * 7
function point(index: number, array: boolean) {
  if (array) return { x: (index + 0.5) * cell, y: 539 }
  const row = Math.floor(Math.log2(index + 1))
  const count = 2 ** row
  return { x: (index + 1.5 - count) * width / count, y: 45 + row * 164 }
}

// Di chuyển giữa hai tầng theo hành lang trống. Hai mã đi ngược chiều
// dùng hai hành lang khác nhau, kể cả khi vượt qua nhiều ô trong mảng.
function move(node: SVGGElement, from: number, to: number, op: Frame['op']) {
  const array = node.dataset.view === 'array'
  const start = point(from, array)
  const end = point(to, array)
  const cursor = { ...start }
  const crossing = op === 'swap' || op === 'sift'
  const tl = gsap.timeline({ defaults: { ease: 'power1.inOut', onUpdate() {
    node.setAttribute('transform', `translate(${cursor.x} ${cursor.y})`)
  } } })
  if (array || crossing) {
    const lane = array ? start.y + Math.sign(to - from) * 82 :
      (start.y + end.y) / 2 - (from > to ? 164 : 0)
    // Từ lá ngoài cùng đi lên, tránh nút con bên phải.
    const edge = !array && from > to ? start.x + (start.x > width * 0.75 ? 84 : -84) : start.x
    tl.to(cursor, { x: edge, y: lane, duration: 0.25 })
      .to(cursor, { x: end.x, duration: 0.52 })
      .to(cursor, { y: end.y, duration: 0.25 })
  } else tl.to(cursor, { ...end, duration: 1.02 })
  return tl
}

function Replay({ step, reduced, frames, first, last }: {
  step: number; reduced: boolean; frames: Frame[]; first: number; last: number
}) {
  const diagram = useRef<SVGSVGElement>(null)
  const [at, setAt] = useState(reduced ? last : first)
  const frame = frames[at]
  const initial = frames[Math.max(0, first - 1)].heap
  const extracted = frames.slice(0, at + 1).filter(f => f.op === 'pop').flatMap(f => f.active)
  useLayoutEffect(() => {
    const svg = diagram.current!
    const timeline = gsap.timeline({ defaults: { duration: 0.76, ease: 'power2.inOut' } })
    const nodes = Array.from(svg.querySelectorAll<SVGGElement>('[data-id]'))
    // Các nút giữ nguyên danh tính. Chỉ tọa độ đích phụ thuộc chỉ số mới.
    for (let i = first; i <= last; i++) {
      const time = (i - first) * (step === 2 ? 2.55 : 1.75)
      const current = frames[i]
      timeline.call(() => setAt(i), [], time)
      if (current.op === 'swap' || current.op === 'sift') {
        const indices = svg.querySelectorAll('.index')
        timeline.to(indices, { opacity: 0, duration: 0.12 }, time)
          .to(indices, { opacity: 1, duration: 0.12 }, time + 0.93)
      }
      for (const node of nodes) {
        const id = Number(node.dataset.id)
        const index = current.heap.findIndex(entry => entry[1] === id)
        const previous = frames[i - 1]?.heap.findIndex(entry => entry[1] === id)
        if (index === previous || i === first) continue
        if (index < 0) {
          timeline.to(node, { opacity: 0, y: '-=42', duration: 0.38 }, time)
          continue
        }
        timeline.add(move(node, previous, index, current.op), time)
      }
    }
    if (reduced) { timeline.progress(1); setAt(last) }
    else setAt(first)
    return () => { timeline.kill() }
  }, [frames, first, last, reduced, step])

  return <div className="heap" data-op={frame.op} data-frame={at}>
    <b className="requirement">R2 / MC2</b>
    <svg ref={diagram} viewBox={`0 0 ${width} 654`} role="img" aria-label="Min-heap và mảng, mỗi phần tử ghi hạn và mã">
      {initial.slice(1).map((_, i) => {
        const parent = point(Math.floor(i / 2), false)
        const child = point(i + 1, false)
        return <line key={i} x1={parent.x} y1={parent.y} x2={child.x} y2={child.y}
          strokeWidth="4" stroke={i + 1 < frame.heap.length ? 'var(--line)' : 'none'} />
      })}
      {frames[0].heap.map((_, i) => <g key={i}>
        <rect x={cell * i + 1} y="500" width={cell - 2} height="78" className="slot" />
        <text x={cell * (i + 0.5)} y="624" className="index">{i}</text>
      </g>)}
      {[false, true].map(array => initial.map(([minute, id], i) => {
        const { x, y } = point(i, array)
        const active = frame.active.includes(id)
        const root = frame.heap[0]?.[1] === id
        return <g key={String(array) + id} data-id={id} data-view={array ? 'array' : 'tree'}
          transform={`translate(${x} ${y})`} className={!active ? 'pair' : step === 1 && !root ? 'pair tied' : 'selected'}>
          <rect x={array ? -77 : -92} y="-39" width={array ? 154 : 184} height="78" rx={array ? 0 : 39} />
          <text y="11">({minute},#{id})</text>
        </g>
      }))}
    </svg>
    <aside>
      <h2>{['Xem đỉnh', 'Gỡ mã #' + frames[1].active[0], 'Lấy các lượt đến hạn'][step - 1]}</h2>
      <b className="cost">{step === 1 ? 'O(1)' : 'O(log H)'}</b>
      <p>{step === 1 ? 'Mỗi nút của min-heap lưu một cặp (hạn, mã).' :
        step === 2 ? 'Tra vị trí, đổi với phần tử cuối rồi vun lại heap.' : 'Chi phí cho mỗi lần lấy đỉnh.'}</p>
      {step > 1 && <p>H là số lượt đang giữ.</p>}
      <div className="trace-note" aria-live="polite">{frame.note}</div>
      {extracted.length > 0 && <p>Đã lấy <b>{extracted.map(id => '#' + id).join(' → ')}</b></p>}
    </aside>
  </div>
}
