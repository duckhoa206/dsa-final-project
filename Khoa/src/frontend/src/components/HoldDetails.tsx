// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Chi tiết một lượt giữ vé

import { useEffect, useRef } from 'react'
import { Badge } from '@/components/ui/badge'
import type { Hold, Inventory } from '../api/tickets'
import { formatOfferPrice, zoneOf } from '../data/demo-seats'
import type { SeatOffer } from '../data/demo-seats'
import { statusLabels } from '../lib/labels'
import { storedToken } from '../lib/my-tickets'
import { HoldCountdown } from './HoldCountdown'

export function HoldDetails({ hold, offers, inventory, deadline, expanded = false }: {
  hold: Hold; offers: readonly SeatOffer[]; inventory: Inventory | null; deadline?: number | null; expanded?: boolean
}) {
  const details = useRef<HTMLDivElement>(null)
  const offer = offers.find(item => item.sectionId === hold.section_id)
  const token = storedToken(hold.hold_id)
  const zone = zoneOf(inventory, hold.section_id)

  useEffect(() => {
    details.current?.focus()
  }, [hold])

  return (
    <div ref={details} className="hold-details" role="status" tabIndex={-1}>
      <strong>Mã giữ vé {hold.hold_id}</strong>
      <Badge variant="outline">{statusLabels[hold.status] ?? hold.status}</Badge>
      <dl>
        <div><dt>Khu khán đài</dt><dd>{offer ? `Phân khu ${offer.stadiumSection}${zone ? '' : ` · Hàng ${offer.row}`}` : `Khu ${hold.section_id}`}</dd></div>
        {!zone && offer?.number != null && hold.expires_at !== null && <div><dt>Ghế demo</dt><dd>{offer.number}</dd></div>}
        {expanded && <div><dt>Mã khách</dt><dd>{hold.customer_id}</dd></div>}
        {expanded && <div><dt>Thời điểm tạo</dt><dd>Phút {hold.created_at}</dd></div>}
        {hold.status === 'HELD' && <div><dt>Thời gian giữ {zone ? 'vé' : 'ghế'}</dt><dd>{deadline != null
          ? <HoldCountdown deadline={deadline} />
          : deadline !== undefined
            ? 'Máy chủ chưa trả thời gian còn lại. Khởi động lại demo rồi thử lại.'
            : 'Chưa có đồng hồ trực tiếp'}</dd></div>}
        {expanded && offer && <div><dt>Giá tham khảo</dt><dd>{formatOfferPrice(offer.priceCents)}</dd></div>}
      </dl>
      {expanded && hold.requires_token && token && <details className="hold-token">
        <summary>Mã bí mật để thao tác trên máy khác</summary>
        <code>{token}</code>
      </details>}
    </div>
  )
}

