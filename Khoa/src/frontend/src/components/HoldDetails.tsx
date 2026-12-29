// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Chi tiết một lượt giữ vé

import { useEffect, useRef } from 'react'
import type { Hold, Inventory } from '../api/tickets'
import type { SeatOffer } from '../data/demo-seats'
import { storedToken } from '../lib/my-tickets'
import { HoldCountdown } from './HoldCountdown'
import { TicketStub } from './TicketStub'

export function HoldDetails({ hold, offers, inventory, deadline, expanded = false }: {
  hold: Hold; offers: readonly SeatOffer[]; inventory: Inventory | null; deadline?: number | null; expanded?: boolean
}) {
  const details = useRef<HTMLDivElement>(null)
  const token = storedToken(hold.hold_id)

  useEffect(() => {
    details.current?.focus()
  }, [hold])

  const timer = hold.status !== 'HELD' ? null
    : deadline != null ? <HoldCountdown deadline={deadline} />
    : <span className="ticket-stub-wait">{deadline !== undefined
      ? 'Máy chủ chưa trả thời gian còn lại. Khởi động lại demo rồi thử lại.'
      : 'Chưa có đồng hồ trực tiếp'}</span>

  return (
    <div ref={details} className="hold-details" role="status" tabIndex={-1}>
      <div className="ticket-stub-frame">
        <TicketStub hold={hold} offers={offers} inventory={inventory} timer={timer} />
      </div>
      {expanded && <dl className="hold-extra">
        <div><dt>Mã khách</dt><dd>{hold.customer_id}</dd></div>
        <div><dt>Thời điểm tạo</dt><dd>Phút {hold.created_at}</dd></div>
      </dl>}
      {expanded && hold.requires_token && token && <details className="hold-token">
        <summary>Mã bí mật để thao tác trên máy khác</summary>
        <code>{token}</code>
      </details>}
    </div>
  )
}
