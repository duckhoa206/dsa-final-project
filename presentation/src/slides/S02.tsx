/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Vòng đời lượt vé, bất biến sức chứa và bốn yêu cầu nghiệp vụ.
*/
import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import './S02.css'

const requirements = [
  ['R1 / MC1', 'Tra theo mã', 'Tra đúng lượt, kể cả lượt đã kết thúc.'],
  ['R2 / MC2', 'Xem lượt sắp hết hạn', 'Hạn sớm nhất, trùng hạn lấy mã nhỏ hơn.'],
  ['R3', 'Hủy theo mã', 'Hủy một lượt đang chờ hoặc đang giữ.'],
  ['R4', 'Cấp vé theo thứ tự chờ', 'Ai chờ trước được cấp trước trong cùng khu.'],
]

const states = [
  { label: 'Đang chờ', x: 0, y: 92, style: 'waiting' },
  { label: 'Đang giữ', x: 590, y: 92, style: 'held' },
  { label: 'Đã xác nhận', x: 1240, y: 4, style: 'closed' },
  { label: 'Hết hạn', x: 1240, y: 92, style: 'expired' },
  { label: 'Đã hủy', x: 1240, y: 180, style: 'closed' },
]

export default function S02({ step, reduced }: { step: number; reduced: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const previous = useRef(0)

  useLayoutEffect(() => {
    const from = previous.current
    previous.current = step
    if (reduced || step !== from + 1) return

    const context = gsap.context(() => {
      const timeline = gsap.timeline({ defaults: { duration: 0.26, ease: 'power2.out' } })
      if (step === 1) {
        timeline.addLabel('cap-ve')
          .from('.s02-entry, .s02-held', { opacity: 0 }, 'cap-ve')
          .addLabel('ket-thuc')
          .from('.s02-branches, .s02-terminal', { opacity: 0 }, 'ket-thuc')
          .from('.s02-cancel', { opacity: 0 })
      }
      if (step === 2) timeline.from('.s02-capacity-part', { opacity: 0, stagger: 0.07 })
      if (step === 3) timeline.from('.s02-requirements > div', { opacity: 0, stagger: 0.045 })
    }, root)
    return () => context.revert()
  }, [step, reduced])

  return <div className="s02-body" ref={root} data-step={step}>
    <svg className="s02-lifecycle" viewBox="0 0 1760 254" role="img"
      aria-label="Đang chờ có thể chuyển sang đang giữ hoặc đã hủy. Đang giữ có thể chuyển sang đã xác nhận, hết hạn hoặc đã hủy.">
      <defs>
        <marker id="s02-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
          <path d="M0 0L5 2.5L0 5Z" />
        </marker>
      </defs>
      <g className="s02-links">
        <path className="s02-entry" d="M340 126H570" />
        <g className="s02-branches">
          <path d="M930 126H1060V38H1220" />
          <path d="M930 126H1220" />
          <path d="M930 126H1060V205H1220" />
        </g>
        <path className="s02-cancel" d="M170 160V232H1220" />
      </g>
      <g className="s02-actions" textAnchor="middle">
        <text x="452" y="110" className="s02-entry">Cấp vé</text>
        <text x="610" y="219" className="s02-cancel">Hủy khi đang chờ</text>
      </g>
      {states.map(({ label, x, y, style }, index) =>
        <g key={label} className={`s02-state s02-${style}${index >= 2 ? ' s02-terminal' : ''}`}
          transform={`translate(${x} ${y})`}>
          <rect x="1" y="1" width="338" height="66" />
          <text x="170" y="35">{label}</text>
        </g>)}
    </svg>

    {step >= 2 && <section className="s02-capacity" aria-label="Sức chứa mỗi khu bằng số chỗ trống cộng số lượt đang giữ và đã xác nhận">
      <h2>Sức chứa mỗi khu <span>=</span></h2>
      <div className="s02-capacity-bar">
        <span className="s02-capacity-part">Còn trống</span>
        <span className="s02-capacity-part">Đang giữ</span>
        <span className="s02-capacity-part">Đã xác nhận</span>
      </div>
    </section>}

    {step >= 3 && <dl className="s02-requirements" aria-label="Bốn yêu cầu">
      {requirements.map(([code, title, description]) =>
        <div key={code}>
          <dt><b>{code}</b><strong>{title}</strong></dt>
          <dd>{description}</dd>
        </div>)}
    </dl>}
  </div>
}
