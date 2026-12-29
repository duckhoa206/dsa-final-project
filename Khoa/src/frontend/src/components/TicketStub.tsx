// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Tấm vé có cuống cho một lượt giữ

import type { ReactNode } from 'react'
import type { Hold, Inventory } from '../api/tickets'
import { formatOfferPrice, zoneOf } from '../data/demo-seats'
import type { SeatOffer } from '../data/demo-seats'
import { statusLabels } from '../lib/labels'
import './TicketStub.css'

type Props = {
  hold: Hold
  offers: readonly SeatOffer[]
  inventory: Inventory | null
  // Đồng hồ hoặc thông báo nằm trên cuống vé khi đang giữ.
  timer?: ReactNode
}

export function TicketStub({ hold, offers, inventory, timer }: Props) {
  const offer = offers.find(item => item.sectionId === hold.section_id)
  // Khu nhiều vé không có ghế cụ thể. Lượt chờ chưa được cấp ghế.
  const zone = zoneOf(inventory, hold.section_id)
  const seated = Boolean(offer && !zone && hold.expires_at !== null)

  return (
    <div className="ticket-stub" data-status={hold.status}>
      <div className="ticket-stub-body">
        <p className="ticket-stub-event">Chung kết World Cup 2026</p>
        <dl className="ticket-stub-seat">
          <div className="ticket-stub-section">
            <dt>{offer ? 'Phân khu' : 'Khu'}</dt>{' '}
            <dd>{offer ? offer.stadiumSection : hold.section_id}</dd>
          </div>
          {seated && offer && <div><dt>Hàng</dt>{' '}<dd>{offer.row}</dd></div>}
          {seated && offer?.number != null && <div><dt>Ghế</dt>{' '}<dd>{offer.number}</dd></div>}
        </dl>
        <p className="ticket-stub-meta">
          <span>{offer ? `Tầng ${offer.stadiumSection[0]}, ${zone ? 'vé theo khu' : 'vé tiêu chuẩn'}` : 'Vé tiêu chuẩn'}</span>
          {offer && <b>{formatOfferPrice(offer.priceCents)}</b>}
        </p>
        <p className="ticket-stub-note">Vé mô phỏng</p>
      </div>
      <div className="ticket-stub-tear">
        <strong className="ticket-stub-code">Mã giữ vé {hold.hold_id}</strong>
        {timer}
        <span className="ticket-stub-status">{statusLabels[hold.status] ?? hold.status}</span>
      </div>
    </div>
  )
}
