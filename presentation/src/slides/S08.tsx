/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Slide 8. Ba tầng vẽ theo phép chiếu trục đo, một lệnh hủy đi qua từng cấu trúc.
*/
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { gsap } from 'gsap'
import './S08.css'

type Point = [number, number]
const W = 540
const D = 330
const levels = [450, 225, 0]
// Chiếu điểm (x, y) trên mặt tấm ở độ cao z xuống mặt phẳng slide.
const iso = (x: number, y: number, z: number): Point =>
  [296 + (x - y) * 0.866, 458 + (x + y) * 0.27 - z]
const poly = (points: Point[]) => points.map(p => p.join()).join(' ')

function Slab({ z, on, children }: { z: number; on: boolean; children?: ReactNode }) {
  const [back, right, front, left] = [iso(0, 0, z), iso(W, 0, z), iso(W, D, z), iso(0, D, z)]
  const down = ([x, y]: Point): Point => [x, y + 20]
  return <g className={on ? 's08-slab is-on' : 's08-slab'}>
    <polygon className="s08-side" points={poly([left, front, down(front), down(left)])} />
    <polygon className="s08-edge" points={poly([front, right, down(right), down(front)])} />
    <polygon className="s08-top" points={poly([back, right, front, left])} />
    {children}
  </g>
}

const tile = (x: number, y: number, w: number, d: number, z: number) =>
  poly([iso(x, y, z), iso(x + w, y, z), iso(x + w, y + d, z), iso(x, y + d, z)])

const [ui, core, store] = levels
const heap: Point[] = [[270, 80], [225, 165], [315, 165], [205, 250], [250, 250]]
const button = iso(410, 122, ui)
// Các chặng của lệnh hủy, đúng thứ tự TicketService::cancel rồi Crow lưu tệp.
const stops: Point[] = [button, iso(100, 135, core), iso(...heap[2], core), iso(450, 90, core), iso(270, 165, store)]

const layers = [
  { y: 92, name: 'Giao diện', tech: 'React, CLI', role: 'Nhận lệnh, hiện kết quả' },
  { y: 317, name: 'Lõi DSA', tech: 'C++17', role: 'Chạy R1–R4 trong bộ nhớ' },
  { y: 542, name: 'Lưu trữ', tech: 'JSON', role: 'Chỉ nạp và ghi' },
]
const works = [
  ['Bảng băm', 'tìm lượt theo mã'],
  ['Heap', 'gỡ hạn của lượt'],
  ['Hàng chờ', 'cấp vé cho người kế'],
]

export default function S08({ step, reduced }: { step: number; reduced: boolean }) {
  const last = [-1, 3, 4][step - 1]
  const first = [-1, 0, 3][step - 1]
  const [at, setAt] = useState(first)
  const token = useRef<SVGGElement>(null)
  const trail = useRef<SVGPolylineElement>(null)

  useLayoutEffect(() => {
    if (step === 1) { setAt(-1); return }
    const cursor = { x: stops[first][0], y: stops[first][1] }
    const done = stops.slice(0, first + 1)
    const draw = () => {
      token.current!.setAttribute('transform', `translate(${cursor.x} ${cursor.y})`)
      trail.current!.setAttribute('points', poly([...done, [cursor.x, cursor.y]]))
    }
    setAt(first)
    draw()
    const tl = gsap.timeline({ defaults: { duration: 1.1, ease: 'power2.inOut', onUpdate: draw } })
    for (let i = first + 1; i <= last; i++) {
      tl.to(cursor, { x: stops[i][0], y: stops[i][1] }, i === first + 1 ? 1.2 : '+=2.4')
        .call(() => { done.push(stops[i]); setAt(i) })
    }
    if (reduced) tl.progress(1)
    return () => { tl.kill() }
  }, [step, first, last, reduced])

  const inCore = at >= 1 && at <= 3
  const layerOn = [step === 1 || at === 0, step === 1 || inCore, step === 1 || at === 4]
  const mark = (stop: number) => at === stop ? 's08-part is-active' : 's08-part'

  return <div className="s08" data-at={at}>
    <svg viewBox="0 0 1760 720" role="img"
      aria-label="Ba tầng giao diện, lõi và lưu trữ. Lệnh hủy đi qua bảng băm, heap, hàng chờ rồi được ghi ra JSON.">
      <Slab z={store} on={layerOn[2]}>
        <g className={mark(4)}>
          <polygon points={tile(190, 85, 160, 160, store)} />
          {[0, 1, 2].map(i => <polyline key={i} points={poly([iso(220, 125 + i * 40, store), iso(320, 125 + i * 40, store)])} />)}
        </g>
      </Slab>
      <Slab z={core} on={layerOn[1]}>
        <g className={mark(1)}>
          {[0, 1, 2, 3, 4].map(i => <polygon key={i} className={i === 2 ? 's08-hit' : ''}
            points={tile(50, 35 + i * 53, 100, 44, core)} />)}
        </g>
        <g className={mark(2)}>
          {[[0, 1], [0, 2], [1, 3], [1, 4]].map(([a, b]) => <polyline key={b}
            points={poly([iso(...heap[a], core), iso(...heap[b], core)])} />)}
          {heap.map(([x, y], i) => {
            const [cx, cy] = iso(x, y, core)
            return <ellipse key={i} className={i === 2 ? 's08-hit' : ''} cx={cx} cy={cy} rx="24" ry="12" />
          })}
        </g>
        <g className={mark(3)}>
          {[0, 1, 2, 3].map(i => <polygon key={i} className={i === 0 ? 's08-hit' : ''}
            points={tile(410, 60 + i * 62, 80, 50, core)} />)}
        </g>
      </Slab>
      <Slab z={ui} on={layerOn[0]}>
        <g className={mark(0)}>
          <polygon points={tile(50, 45, 250, 240, ui)} />
          <polygon className="s08-hit" points={tile(335, 130, 150, 75, ui)} />
          <text className="s08-button" transform={`matrix(.866 .27 -.866 .27 ${iso(410, 181, ui).join(' ')})`}>Hủy</text>
        </g>
      </Slab>

      {step > 1 && <>
        <polyline ref={trail} className="s08-trail" />
        <g ref={token} className="s08-token">
          <rect x="-46" y="-70" width="92" height="48" rx="24" />
          <path d="M-10 -23H10L0 -8Z" />
          <text y="-35">#2</text>
        </g>
      </>}

      {layers.map((layer, i) => {
        const [x, y] = iso(W, 0, levels[i])
        return <g key={layer.name} className={layerOn[i] ? 's08-label' : 's08-label is-quiet'}>
          <polyline points={poly([[x + 10, y], [860, y], [900, layer.y - 14]])} />
          <text x="920" y={layer.y} className="s08-name">{layer.name}</text>
          <text x="1180" y={layer.y} className="s08-tech">{layer.tech}</text>
          {(i !== 1 || step === 1) && <text x="920" y={layer.y + 48}>{layer.role}</text>}
        </g>
      })}
      <g className="s08-link">
        <text x="920" y="222">Web đi qua FastAPI và Crow</text>
      </g>
      {step > 1 && works.map(([name, work], i) => <g key={name}
        className={at === i + 1 ? 's08-work is-active' : at > i + 1 ? 's08-work is-done' : 's08-work'}>
        <text x="920" y={372 + i * 46} className="s08-order">{i + 1}</text>
        <text x="960" y={372 + i * 46} className="s08-what">{name}</text>
        <text x="1140" y={372 + i * 46}>{work}</text>
      </g>)}
      {step === 3 && <text x="920" y="664" className="s08-close">R1–R4 không truy vấn qua tầng lưu trữ.</text>}
    </svg>
  </div>
}
