// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Vẽ mạng nhện theo thang 0–100 và đọc số liệu gốc bằng trình đọc màn hình

import { useLayoutEffect, useRef, useState } from 'react'

type Axis = { key: string; label: string }
export type RadarSeries = {
  name: string
  values: (number | null)[]
  kind: 'player' | 'average'
  dashed?: boolean
  displayValues?: string[]
}

function wrapLabel(label: string) {
  const lines: string[] = []
  for (const word of label.split(' ')) {
    const last = lines.length - 1
    if (last >= 0 && lines[last].length + word.length < 10) lines[last] += ' ' + word
    else lines.push(word)
  }
  return lines
}

function seriesPath(points: (string | null)[]) {
  const gap = points.indexOf(null)
  if (gap === -1) return 'M' + points.join(' L') + ' Z'

  // Bắt đầu sau chỗ thiếu để vẫn nối trục cuối với trục đầu nếu đủ số liệu.
  const ordered = [...points.slice(gap + 1), ...points.slice(0, gap)]
  return ordered.map((point, i) => {
    if (!point) return ''
    if (ordered[i - 1]) return 'L' + point
    // Đoạn dài 0 với đầu nét tròn giữ lại điểm đứng riêng giữa hai trục thiếu.
    return 'M' + point + (ordered[i + 1] ? '' : ' l0,0')
  }).join(' ')
}

export function RadarChart({ axes, series }: { axes: Axis[]; series: RadarSeries[] }) {
  const svg = useRef<SVGSVGElement>(null)
  const [width, setWidth] = useState(320)

  useLayoutEffect(() => {
    const element = svg.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) setWidth(entry.contentRect.width)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  // Tính theo chiều rộng thật để chữ luôn giữ cỡ chữ của trang.
  const radius = Math.max(32, width / 2 - 82)
  const halfHeight = radius + 64
  const directions = axes.map((axis, index) => {
    const angle = 2 * Math.PI * index / axes.length
    return { ...axis, x: Math.sin(angle), y: -Math.cos(angle) }
  })
  function point(index: number, value: number) {
    const { x, y } = directions[index]
    const distance = radius * value / 100
    return `${x * distance},${y * distance}`
  }

  return (
    <>
      <svg ref={svg} className="analysis-radar" width="100%" height={2 * halfHeight} role="img"
        aria-label={`Mạng nhện ${axes.length} chỉ số, ${series.map(item => item.name).join(', ')}`}>
        <g transform={`translate(${width / 2} ${halfHeight})`}>
          <g fill="none" stroke="var(--color-border)">
            {[25, 50, 75, 100].map(level => (
              <polygon key={level} points={axes.map((_, index) => point(index, level)).join(' ')} />
            ))}
            {directions.map(({ key, x, y }) => <line key={key} x2={x * radius} y2={y * radius} />)}
          </g>
          {series.map(({ kind, values, dashed }, index) => {
            const points = values.map((value, i) => value == null ? null : point(i, value))
            const reference = kind === 'average' && dashed
            const color = kind === 'player' ? 'var(--color-primary)'
              : reference ? 'var(--color-muted-foreground)' : 'var(--color-foreground)'
            return <path key={index} d={seriesPath(points)} stroke={color} strokeWidth={2}
              strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dashed ? '5 4' : undefined}
              fill={reference || points.includes(null) ? 'none' : color} fillOpacity={kind === 'player' ? .2 : .08} />
          })}
          {directions.map(({ key, label, x, y }) => {
            const lines = wrapLabel(label)
            const left = Math.max(-1, Math.min(1, x * 1.25)) * (width / 2 - 40)
            const top = y * (radius + 33) - (lines.length - 1) * 8
            return (
              <text key={key} textAnchor="middle" fill="currentColor">
                {lines.map((line, i) => (
                  <tspan key={i} x={left} y={top + i * 16 + 4}>{line}</tspan>
                ))}
              </text>
            )
          })}
        </g>
      </svg>
      <table className="sr-only">
        <caption>Giá trị từng trục mạng nhện</caption>
        <thead><tr><th scope="col">Chỉ số</th>
          {series.map(item => <th key={item.name} scope="col">{item.name}</th>)}
        </tr></thead>
        <tbody>
          {axes.map(({ key, label }, i) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              {series.map(item => <td key={item.name}>{item.displayValues?.[i] ?? item.values[i] ?? '—'}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
