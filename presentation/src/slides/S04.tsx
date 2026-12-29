/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Theo mã qua hàm băm, duyệt chuỗi và phân phối lại các nút khi tăng số ô.
*/
import { useCallback } from 'react'
import { useReplay, useTrace } from '../dsa/replay'
import './S04.css'

type Query = { id: number; bucket: number; visited: number; found: boolean }
type Frame = { buckets: number[][]; queries: Query[] }
type Props = { step: number; reduced: boolean }
const column = (i: number) => 36 + i % 16 * 72

function Slots({ frame, y }: { frame: Frame; y: number }) {
  return <>{frame.buckets.map((_, i) =>
    <g key={i} transform={`translate(${column(i)} ${y + 324 * Math.floor(i / 16)})`}
      className={i >= 16 ? 's04-extra' : ''}>
      <rect className={frame.queries[0].bucket === i ? 's04-focus' : 's04-slot'} x="-35" y="-30" width="70" height="60" />
      <text y="10">{i}</text>
    </g>)}</>
}

function Lookup({ frame }: { frame: Frame }) {
  const bucket = frame.queries[0].bucket
  const chain = frame.buckets[bucket]
  const x = column(bucket)
  return <>
    <svg viewBox="0 0 1152 690" role="img" aria-label="Ba mã cùng đi vào một ô. Chỉ hai mã có trong chuỗi.">
      <path className="s04-line" d={`M145 50 H200 L360 141 H${x} V278 m-11 -14 11 14 11 -14 M145 141 H360 M145 232 H200 L360 141`} />
      <rect className="s04-gate" x="414" y="104" width="208" height="74" />
      <text x="518" y="75" className="s04-label">Hàm băm</text>
      <text x="518" y="152" className="s04-function">h(mã)</text>
      <text x={x} y="75" className="s04-label">Ô <tspan className="s04-index">{bucket}</tspan></text>
      {frame.queries.map(({ id }, i) =>
        <text key={id} x="83" y={62 + i * 91} className="s04-code">#{id}</text>)}
      <Slots frame={frame} y={320} />
      <path className="s04-line" d={`M${x} 350 V406 H298 V470 m-11 -14 11 14 11 -14`} />
      {chain.map((id, i) => <g key={id} transform={`translate(${298 + i * 300} 536)`}>
        <path className="s04-line" d="M99 0 H195 m-14 -11 14 11 -14 11" />
        <rect className="s04-node" x="-94" y="-50" width="188" height="100" rx="50" />
        <rect className={`s04-ring s04-ring-${i}`} x="-94" y="-50" width="188" height="100" rx="50" />
        <text y="14" className="s04-code">#{id}</text>
      </g>)}
      <text className="s04-label" x="915" y="547">Hết chuỗi</text>
      {frame.queries.map(({ id, visited, found }, i) => <g key={id}>
        <g className={`s04-token s04-token-${i}`}>
          <rect x="-56" y="-31" width="112" height="62" rx="31" />
          <text y="11">#{id}</text>
        </g>
        {chain.slice(0, visited).map((node, j) =>
          <text key={node} className={`s04-test s04-test-${i}-${j}`}
            x={298 + 300 * j} y="650">#{id} {found && j === visited - 1 ? '=' : '≠'} #{node}</text>)}
      </g>)}
    </svg>
    <aside>
      <h2>Bảng băm</h2>
      <p>Ba mã vào ô <b>{bucket}</b> của bảng <b>{frame.buckets.length}</b> ô.</p>
      <p>Chỉ <b>#{chain[0]}</b> và <b>#{chain[1]}</b> có trong chuỗi.</p>
      {frame.queries.slice(1).map(({ id, found, visited }) =>
        <div key={id} className={`s04-result s04-result-${id}`}>
          <strong>Tra <b>#{id}</b></strong>
          <p>{found ? 'Tìm thấy' : 'Không tìm thấy'} sau <b>{visited}</b> nút.</p>
        </div>)}
    </aside>
  </>
}

function compare(tl: gsap.core.Timeline, frame: Frame) {
  tl.set('.s04-result', { opacity: 0 })
  frame.queries.forEach(({ id, bucket, visited }, i) => {
    const token = '.s04-token-' + i
    tl.set(token, { x: 200, y: 50 + i * 91, opacity: 1 }, '+=0.35')
      .to(token, { x: 360, y: 141, duration: 0.32 })
      .set('.s04-function', { opacity: 0 })
      .to(token, { x: 518, duration: 0.3 })
      .to(token, { x: column(bucket) }, '+=0.35')
      .set('.s04-function', { opacity: 1 })
      .to(token, { y: 320 }).set(token, { opacity: 0 })
    for (let j = 0; j < visited; j++) {
      tl.to('.s04-ring-' + j, { opacity: 1, duration: 0.16 }, '+=0.3')
        .set(`.s04-test-${i}-${j}`, { opacity: 1 })
        .to('.s04-ring-' + j, { opacity: 0, duration: 0.16 }, '+=0.65')
    }
    if (i) tl.to('.s04-result-' + id, { opacity: 1, duration: 0.25 })
    if (i < frame.queries.length - 1) tl.set('.s04-test', { opacity: 0 }, '+=0.3')
  })
}

function positions(frame: Frame) {
  return frame.buckets.flatMap((bucket, i) => bucket.map((id, j) => ({
    id, x: column(i), y: 135 + Math.floor(i / 16) * 324 + j * 64,
  })))
}

function expand(tl: gsap.core.Timeline, before: Frame, after: Frame) {
  const old = positions(before)
  tl.set('.s04-extra, .s04-after', { opacity: 0 })
  tl.addLabel('expand', 1.7)
    .to('.s04-extra', { opacity: 1 }, 'expand')
    .to('.s04-before', { opacity: 0 }, 'expand')
  for (const node of positions(after)) {
    const start = old.find(item => item.id === node.id)
    const target = '.s04-id-' + node.id
    if (!start) {
      tl.from(target, { opacity: 0, y: -2 }, 'expand+=3.3')
    } else if (start.y > node.y) {
      // Nút sau né sang cạnh để nút trước đi xuống hàng mới rồi mới tiến lên.
      tl.set(target, { y: start.y - node.y }, 0)
        .to(target, { x: 66, duration: 0.32 }, 'expand+=0.72')
        .to(target, { x: 0, duration: 0.32 }, 'expand+=1.85')
        .to(target, { y: 0, duration: 0.32 }, 'expand+=2.17')
    } else if (start.y < node.y) {
      // Chuyển từ cuối chuỗi trước để các nút cùng cột không đi xuyên nhau.
      const delay = node.id === after.queries[0].id ? 1.95 : 0.52 + (263 - start.y) / 160
      tl.from(target, { y: start.y - node.y, duration: 0.85 }, 'expand+=' + delay)
    }
  }
  tl.to('.s04-after', { opacity: 1 }, 'expand+=2.8')
}

function Expanded({ before, after, summary }: { before: Frame; after: Frame; summary: boolean }) {
  const query = after.queries[0]
  const count = positions(before).length
  const added = positions(after).find(n => !before.buckets.flat().includes(n.id))!
  return <>
    <svg viewBox="0 0 1152 690" role="img" aria-label="Mỗi cột bên dưới một ô là chuỗi mã của ô đó.">
      <Slots frame={after} y={54} />
      {!summary && <g className="s04-before">
        <rect className="s04-focus" x={column(before.queries[0].bucket) - 35} y="24" width="70" height="60" />
        <text x={column(before.queries[0].bucket)} y="64">{before.queries[0].bucket}</text>
      </g>}
      {positions(after).map(({ id, x, y }) =>
        <g key={id} transform={`translate(${x} ${y})`}>
          <g className={`s04-id-${id}`}>
            <circle r="30" className={id === query.id ? 's04-focus' : 's04-node'} />
            <text y="10">{id}</text>
          </g>
        </g>)}
    </svg>
    <aside>
      {summary ? <>
        <h2>Tra theo mã</h2>
        <b className="cost">O(1)</b>
        <p>Kỳ vọng khi các mã phân bố đều.</p>
        <div className="s04-result"><b className="cost">O(n)</b>
          <p>Khi cả <b>n</b> mã dồn vào một ô.</p>
          <p>Mở rộng bảng cũng phải băm lại cả <b>n</b> mã.</p>
        </div>
      </> : <>
        <h2>Ngưỡng tải</h2>
        <b className="cost">{count}/{before.buckets.length} = 3/4</b>
        <p>Chèn <b>#{added.id}</b> là thêm bản ghi thứ <b>{count + 1}</b>. Bảng tăng từ <b>{before.buckets.length}</b> lên <b>{after.buckets.length}</b> ô.</p>
        <p>Mỗi cột là một chuỗi mã.</p>
        <div className="s04-result s04-after">
          <strong><b>#{query.id}</b> tách sang ô <b>{query.bucket}</b>.</strong>
          <p>Tra lại chỉ duyệt <b>{query.visited}</b> nút.</p>
        </div>
      </>}
    </aside>
  </>
}

function Diagram({ frames, step, reduced }: Props & { frames: Frame[] }) {
  const [lookup, before, after] = frames
  const root = useReplay(reduced, useCallback(tl => {
    if (step === 1) compare(tl, lookup)
    if (step === 2) expand(tl, before, after)
  }, [step, lookup, before, after]))
  return <div ref={root} className="s04-body">
    <b className="requirement">R1 / MC1</b>
    {step === 1 ? <Lookup frame={lookup} /> : <Expanded before={before} after={after} summary={step === 3} />}
  </div>
}

export default function S04(props: Props) {
  const frames = useTrace<Frame>('hash')
  if (!frames) return null
  return frames.length ? <Diagram key={props.step} {...props} frames={frames} /> : <p>Thiếu dữ liệu bảng băm.</p>
}
