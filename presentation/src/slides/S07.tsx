/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Đối chiếu R3 với R2 và thời gian xử lý khi gỡ ngay hoặc xóa lười.
*/
import { useCallback } from 'react'
import { useReplay, useTrace } from '../dsa/replay'
import './S07.css'

type Props = { step: number; reduced: boolean }
type HeapFrame = { heap: [number, number][]; active: number[] }

function point(i: number) {
  const row = Math.floor(Math.log2(i + 1))
  return { x: (i + 1.5 - 2 ** row) * 800 / 2 ** row, y: 60 + 122 * row }
}

function Conflict({ reduced }: { reduced: boolean }) {
  const frames = useTrace<HeapFrame>('heap')
  const root = useReplay(reduced, useCallback(tl => {
    if (!frames?.length) return
    tl.from('.s07-record', { opacity: 0, x: -50 }, 0.6)
      .from('.s07-target', { opacity: 0 }, 1.5)
      .from('.s07-problem', { opacity: 0 }, 1.9)
  }, [frames]))
  if (!frames) return null
  if (!frames.length) return <p>Thiếu dữ liệu heap.</p>
  const heap = frames[0].heap
  const cancel = frames[1].active[0]
  const [deadline] = heap.find(([, id]) => id === cancel)!
  return <div ref={root} className="s07-conflict">
    <section>
      <h2>Heap theo hạn</h2>
      <p>Đỉnh cho biết lượt hết hạn sớm nhất.</p>
      <svg viewBox="0 0 800 370" role="img" aria-label="Heap ở slide 5. Mã cần hủy nằm dưới đỉnh.">
        {heap.slice(1).map((_, i) => {
          const parent = point(Math.floor(i / 2))
          const child = point(i + 1)
          return <line key={i} x1={parent.x} y1={parent.y} x2={child.x} y2={child.y} />
        })}
        {heap.map(([minute, id], i) => {
          const { x, y } = point(i)
          return <g key={id} transform={`translate(${x} ${y})`} className={i ? 's07-pair' : 's07-root'}>
            <rect x="-88" y="-36" width="176" height="72" rx="36" />
            {id === cancel && <rect className="s07-target" x="-88" y="-36" width="176" height="72" rx="36" />}
            <text y="11">({minute},#{id})</text>
          </g>
        })}
      </svg>
      <p className="s07-problem">Thiếu chỉ mục, phải dò heap để tìm <b>#{cancel}</b>.</p>
    </section>
    <section>
      <h2>Bảng băm theo mã</h2>
      <p>Tra mã lấy được bản ghi cần hủy.</p>
      <svg viewBox="0 0 800 370" role="img" aria-label="Tra theo mã trả về trạng thái và hạn của riêng lượt đó.">
        <g className="s07-root" transform="translate(95 182)">
          <rect x="-87" y="-45" width="174" height="90" rx="45" />
          <text y="12">#{cancel}</text>
        </g>
        <path d="M193 182 H314 m-18 -14 18 14 -18 14" />
        <g className="s07-record">
          <path d="M340 58 H798 M340 141 H798 M340 224 H798 M340 307 H798" />
          <text x="354" y="110">Mã</text><text x="784" y="110">#{cancel}</text>
          <text x="354" y="193">Trạng thái</text><text x="784" y="193">Đang giữ</text>
          <text x="354" y="276">Hạn</text><text x="784" y="276">Phút <tspan>{deadline}</tspan></text>
        </g>
      </svg>
      <p className="s07-problem">Bảng băm không cho biết thứ tự hết hạn.</p>
    </section>
  </div>
}

// Trung vị theo từng trạng thái, làm tròn như bảng soonest_50 của Thiện.
// Nguồn: Thiện/so-sanh-khi-huy/ket-qua-sau-dot-huy.csv, 100.000 bản ghi.
const methods = [
  { name: 'Gỡ ngay', cancel: 1416, peek: 0.034, action: 'Gỡ khỏi heap khi hủy.', query: 'Đọc đỉnh heap.' },
  { name: 'Xóa lười', cancel: 855, peek: 673, action: 'Chỉ đổi trạng thái.', query: <>Dọn <b>5.000</b> mục cũ ở đỉnh.</> },
]
const maximum = Math.max(...methods.flatMap(m => [m.cancel, m.peek]))
const format = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 })

function Measure({ value, phase }: { value: number; phase: string }) {
  return <div className={`s07-measure s07-${phase}`}>
    <b>{format.format(value)} µs</b>
    <svg viewBox="0 0 580 16" aria-hidden="true">
      <rect width={580 * value / maximum} height="16" />
    </svg>
  </div>
}

function Measurements({ step, reduced }: Props) {
  const root = useReplay(reduced, useCallback(tl => {
    if (step === 3) {
      tl.from('.s07-decision', { opacity: 0 })
      return
    }
    // Hai cách cùng bắt đầu từng phép đo và dùng cùng thang thời gian.
    tl.addLabel('cancel', 0.5).addLabel('peek', 3.6)
    for (const [i, method] of methods.entries()) {
      for (const phase of ['cancel', 'peek'] as const) {
        const selector = `.s07-row-${i} .s07-${phase}`
        const duration = 2.35 * method[phase] / maximum
        tl.from(selector + ' rect', { scaleX: 0, ease: 'none', duration }, phase)
          .from(selector + ' > b', { opacity: 0, duration: 0.2 }, phase + '+=' + duration)
      }
    }
    tl.from('.s07-action', { opacity: 0 }, 'cancel')
      .from('.s07-query', { opacity: 0 }, 'peek')
      .from('.s07-note', { opacity: 0 }, 'peek+=1.5')
  }, [step]))
  return <div ref={root} className="s07-measurements">
    <p><b>100.000</b> bản ghi, <b>10.000</b> lượt đang giữ. Hủy <b>50%</b> số lượt đang giữ, bắt đầu từ hạn sớm nhất.</p>
    <div className="s07-grid s07-head">
      <span>Cách xử lý</span><span>Cả đợt hủy</span><span>Lần xem hạn đầu tiên sau hủy</span>
    </div>
    {methods.map((method, i) => <div className={`s07-grid s07-row s07-row-${i}`} key={method.name}>
      <h2>{method.name}</h2>
      <div>
        <Measure value={method.cancel} phase="cancel" />
        <p className="s07-action">{method.action}</p>
      </div>
      <div>
        <Measure value={method.peek} phase="peek" />
        <p className="s07-query">{method.query}</p>
      </div>
    </div>)}
    {step === 2
      ? <p className="s07-note"><b>0,034 µs</b> gần giới hạn đo của đồng hồ. Chỉ dùng để so bậc độ lớn.</p>
      : <div className="s07-decision">
        <h2>Nhóm chọn gỡ ngay vì hệ thống xem hạn liên tục.</h2>
        <p>Đợt hủy chậm hơn. Mỗi lần đổi chỗ trong heap phải cập nhật chỉ mục vị trí.</p>
      </div>}
  </div>
}

export default function S07(props: Props) {
  return <div className="s07-body">
    <b className="requirement">R3 / R2</b>
    {props.step === 1 ? <Conflict reduced={props.reduced} /> : <Measurements key={props.step} {...props} />}
  </div>
}
