// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Danh sách vé tạo trên trình duyệt này

import { ArrowRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { sectionLabel } from '../data/demo-seats'
import type { SeatOffer } from '../data/demo-seats'
import type { OwnedTicket } from '../hooks/useMyTickets'
import { statusLabels } from '../lib/labels'
import { HoldCountdown } from './HoldCountdown'

type Props = { tickets: OwnedTicket[]; offers: readonly SeatOffer[]; onOpen: (holdId: number) => void }

export function MyTicketList({ tickets, offers, onOpen }: Props) {
  if (!tickets.length) return <p className="ticket-list-empty">Vé bạn giữ trên trình duyệt này sẽ hiện ở đây.</p>
  return (
    <ul className="ticket-list">
      {tickets.map(({ hold, receivedAt }) => (
        <li key={hold.hold_id}>
          <button type="button" onClick={() => onOpen(hold.hold_id)}>
            <span>Mã {hold.hold_id} · {sectionLabel(offers, hold.section_id)}</span>
            {hold.status === 'HELD' && hold.remaining_ms != null &&
              <HoldCountdown deadline={receivedAt + hold.remaining_ms} />}
            <Badge variant="outline">{statusLabels[hold.status] ?? hold.status}</Badge>
            <ArrowRight aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  )
}
