// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Thẻ xem nhanh thông tin cầu thủ từ bảng đã tải

import { useEffect, useState, type ReactNode } from 'react'
import { HoverCard } from 'radix-ui'
import type { StatisticRow, StatisticValue } from '@/api/fifa-statistics'
import { formatMinutes, PlayerPortrait, positions } from './PlayerAnalysis'
import './PlayerHoverCard.css'

const statsByPosition: Record<string, [string, string][]> = {
  Forward: [['Goals', 'Bàn thắng'], ['Assists', 'Kiến tạo'], ['AttemptAtGoal', 'Cú sút']],
  Midfielder: [['Goals', 'Bàn thắng'], ['Assists', 'Kiến tạo'], ['passAccuracy', 'Chuyền đúng']],
  Defender: [['passAccuracy', 'Chuyền đúng'], ['LinebreaksAttemptedCompleted', 'Xuyên tuyến'], ['ForcedTurnovers', 'Buộc mất bóng']],
  Goalkeeper: [['GoalkeeperSaves', 'Cứu thua'], ['passAccuracy', 'Chuyền đúng'], ['MatchesPlayed', 'Số trận']],
}
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

function format(value: StatisticValue | undefined, unit = '') {
  if (value == null) return '—'
  return (typeof value === 'number' ? number.format(value) : value) + unit
}

function ageAtFinal(birthDate?: string | null) {
  if (!birthDate) return null
  return 2026 - Number(birthDate.slice(0, 4)) - Number(birthDate.slice(5, 10) > '07-19')
}

export function PlayerHoverCard({ row, values, selected, children }: {
  row: StatisticRow
  values: StatisticRow['values']
  selected: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (selected) setOpen(false)
  }, [selected])

  const position = row.position ?? ''
  const age = ageAtFinal(row.birthDate)
  const minutes = Number(values.TimePlayed ?? 0)

  return (
    <HoverCard.Root openDelay={200} closeDelay={80} open={open && !selected}
      onOpenChange={next => setOpen(next && !selected && window.matchMedia('(any-hover: hover)').matches)}>
      <HoverCard.Trigger asChild
        onPointerEnter={event => { if (selected) event.preventDefault() }}
        onFocus={event => { if (selected || !event.target.matches(':focus-visible')) event.preventDefault() }}
        onTouchStartCapture={event => {
          // Giữ thao tác chạm chọn cầu thủ khi Radix chặn mặc định của touchstart.
          event.stopPropagation()
        }}>
        <th scope="row" className="fifa-name-column">{children}</th>
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content className="player-hover-card" role="note" side="right" align="start"
          sideOffset={8} collisionPadding={12}>
          <div className="player-hover-profile">
            <PlayerPortrait photoUrl={row.photoUrl} />
            <div>
              <strong>{row.name}</strong>
              <p>
                {row.flagUrl && <img className="fifa-flag" src={row.flagUrl} alt="" />}
                {row.teamLabel ?? row.teamName}
              </p>
              <p>{[positions[position], row.jerseyNumber != null && `số ${row.jerseyNumber}`,
                age != null && `${age} tuổi`].filter(Boolean).join(', ')}</p>
            </div>
          </div>
          <p>{format(values.MatchesPlayed ?? (minutes === 0 ? 0 : null))} trận, {formatMinutes(minutes)} phút</p>
          {minutes === 0 ? <p>Chưa ra sân ở giải này.</p> : (
            <dl className="player-hover-stats">
              {statsByPosition[position]?.map(([key, label]) => (
                <div key={key}><dt>{label}</dt><dd>{format(values[key], key === 'passAccuracy' ? '%' : '')}</dd></div>
              ))}
            </dl>
          )}
          <p className="player-hover-hint">Bấm để xem phân tích</p>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  )
}
