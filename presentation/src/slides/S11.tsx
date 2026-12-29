/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: So sánh trung vị MC1, MC2 với quét tuyến tính và kết quả kiểm thử.
*/
import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import './S11.css'

// Huy/do-hieu-nang/ket-qua-mc1.csv: trung vị hash_ns và linear_ns theo số bản ghi.
// Khoa/do-hieu-nang/ket-qua-mc2-xem-han.csv: trung vị ns theo số bản ghi và phương án.
// Mỗi trung vị lấy từ 7 lô, 2.000 truy vấn mỗi lô. Các hằng số giữ đơn vị ns.
const measurements = [
  {
    id: 'MC1', title: 'Tra theo mã', machine: 'i5-12450H', method: 'Bảng băm', decimals: 3,
    samples: [
      { records: 10_000, indexed: 241_100, scan: 11_309_100, ratioDigits: 2 },
      { records: 100_000, indexed: 419_700, scan: 781_113_500, ratioDigits: 3 },
    ],
  },
  {
    id: 'MC2', title: 'Xem hạn gần nhất', machine: 'i7-13645HX', method: 'Heap', decimals: 4,
    samples: [
      { records: 10_000, indexed: 1_541, scan: 801_710, ratioDigits: 2 },
      { records: 100_000, indexed: 1_707, scan: 7_041_110, ratioDigits: 2 },
    ],
  },
]

const count = new Intl.NumberFormat('vi-VN')
const ticks = ['10⁻³', '10⁻²', '10⁻¹', '10⁰', '10¹', '10²', '10³']
const plotStart = 148
const decadeWidth = 90

function Comparison({ data }: { data: typeof measurements[number] }) {
  const format = new Intl.NumberFormat('vi-VN', {
    minimumFractionDigits: data.decimals, maximumFractionDigits: data.decimals,
  })
  return <section className="s11-chart" aria-labelledby={`s11-${data.id}`}>
    <div className="s11-chart-head">
      <h2 id={`s11-${data.id}`}><b>{data.id}</b> {data.title}</h2>
      <p>Máy đo <b>{data.machine}</b></p>
    </div>
    <svg viewBox="0 0 848 380" role="img"
      aria-label={`Thời gian của ${data.method} và quét tuyến tính, tính bằng mili giây trên thang log.`}>
      {ticks.map((label, index) => {
        const x = plotStart + index * decadeWidth
        return <g key={label}>
          <path className="s11-gridline" d={`M${x} 53V138 M${x} 225V336`} />
          <text className="s11-tick" x={x} y="367" textAnchor="middle">{label}</text>
        </g>
      })}
      <path className="s11-gridline" d={`M${plotStart} 336H${plotStart + 6 * decadeWidth}`} />
      {data.samples.map(({ records, indexed, scan, ratioDigits }, index) => {
        const y = 33 + index * 172
        const ratio = Number((scan / indexed).toPrecision(ratioDigits))
        return <g key={records} transform={`translate(0 ${y})`}>
          <text className="s11-sample"><tspan className="s11-number">{count.format(records)}</tspan> bản ghi</text>
          <text className="s11-ratio" x="848" textAnchor="end">
            Nhanh hơn khoảng <tspan className="s11-number">{count.format(ratio)}</tspan> lần
          </text>
          {[{ label: data.method, ns: indexed }, { label: 'Quét', ns: scan }].map(({ label, ns }, row) => {
            const barY = 40 + row * 45
            const milliseconds = ns / 1_000_000
            return <g key={label}>
              <text y={barY} dominantBaseline="central">{label}</text>
              <rect className={`s11-bar ${row === 0 ? 's11-indexed' : 's11-scan'}`}
                x={plotStart} y={barY - 12} width={(Math.log10(milliseconds) + 3) * decadeWidth} height="24" />
              <text className="s11-number s11-value" x="848" y={barY} textAnchor="end" dominantBaseline="central">
                {format.format(milliseconds)}
              </text>
            </g>
          })}
        </g>
      })}
    </svg>
  </section>
}

export default function S11({ step, reduced }: { step: number; reduced: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const previous = useRef(0)

  useLayoutEffect(() => {
    const from = previous.current
    previous.current = step
    if (reduced || step !== from + 1) return
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ defaults: { duration: 0.3, ease: 'power2.out' } })
      if (step <= 2) {
        const chart = `.s11-chart:nth-child(${step})`
        timeline.addLabel('so-do')
          .from(`${chart} .s11-bar`, { scaleX: 0, transformOrigin: 'left center' }, 'so-do')
          .from(`${chart} .s11-value, ${chart} .s11-ratio`, { opacity: 0, duration: 0.18 }, 'so-do+=0.14')
      } else {
        timeline.from('.s11-check', { opacity: 0, stagger: 0.07 })
      }
    }, root)
    return () => context.revert()
  }, [step, reduced])

  return <div className="s11-body" ref={root}>
    <div className="s11-method">
      <p>Trung vị <b>7</b> lần đo, mỗi lần <b>2.000</b> truy vấn</p>
      <p>So sánh trong từng máy đo</p>
      <p>Thời gian (ms) · thang log</p>
    </div>
    <div className="s11-charts">
      {measurements.slice(0, Math.min(step, 2)).map(data => <Comparison key={data.id} data={data} />)}
    </div>
    {step >= 3 && <div className="s11-tests" aria-label="Kết quả kiểm thử">
      <div className="s11-check"><b>7/7</b><p>Ca CTest đạt<br /><span>Chạy lại ngày <b>29/12/2026</b></span></p></div>
      <div className="s11-check"><b>50.000</b><p>Bước ngẫu nhiên<br /><span>Khớp mô hình tham chiếu</span></p></div>
    </div>}
  </div>
}
