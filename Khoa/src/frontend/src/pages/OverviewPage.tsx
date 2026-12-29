// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Trang tổng quan hoạt động giữ vé

import { ArrowRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { Inventory, Overview, TicketsClient } from '../api/tickets'
import { ErrorNotice } from '../components/ErrorNotice'
import { HoldCountdown } from '../components/HoldCountdown'
import { MyTicketList } from '../components/MyTicketList'
import { TicketStub } from '../components/TicketStub'
import { sectionLabel } from '../data/demo-seats'
import type { SeatOffer } from '../data/demo-seats'
import type { knockoutMatches } from '../data/world-cup'
import type { OwnedTicket } from '../hooks/useMyTickets'
import { useOverview } from '../hooks/useOverview'
import { statusLabels } from '../lib/labels'
import './OverviewPage.css'

type Props = {
  tickets: TicketsClient
  match?: (typeof knockoutMatches)[number]
  offers: readonly SeatOffer[]
  inventory: Inventory | null
  myTickets: OwnedTicket[]
  onBook: () => void
  onShowSection: (stadiumSection: string) => void
  onLookup: (holdId: number) => void
}

// Gộp sức chứa các khu theo tầng khán đài (chữ số đầu của số phân khu).
function byTier(sections: Overview['sections'], offers: readonly SeatOffer[]) {
  const tiers = new Map<string, { capacity: number; available: number; held: number; confirmed: number }>()
  for (const section of sections) {
    const offer = offers.find(item => item.sectionId === section.section_id)
    const name = offer ? `Tầng ${offer.stadiumSection[0]}` : 'Khu khác'
    const tier = tiers.get(name) ?? { capacity: 0, available: 0, held: 0, confirmed: 0 }
    tier.capacity += section.capacity
    tier.available += section.available
    tier.held += section.held
    tier.confirmed += section.confirmed
    tiers.set(name, tier)
  }
  return [...tiers].sort(([first], [second]) => first.localeCompare(second, 'vi'))
}

export function OverviewPage({ tickets, match, offers, inventory, myTickets, onBook, onShowSection, onLookup }: Props) {
  const { data, error, refresh } = useOverview(tickets)
  const overview = data?.overview
  const next = overview?.next_expiring
  const queues = overview?.sections.filter(section => section.waiting > 0) ?? []
  // Lượt đang mở mới nhất hiện thành tấm vé, các lượt còn lại nằm trong danh sách.
  const featured = myTickets.find(item => item.hold.status === 'HELD')
    ?? myTickets.find(item => item.hold.status === 'WAITING')
  const others = myTickets.filter(item => item !== featured)
  const totals = overview && [
    ['available', 'Còn trống', overview.totals.available],
    ['held', 'Đang giữ', overview.totals.held],
    ['confirmed', 'Đã xác nhận', overview.totals.confirmed],
    ['waiting', 'Đang chờ', overview.totals.waiting],
  ] as const

  return (
    <div className="overview">
      <section className="event" aria-labelledby="overview-event-title">
        <div className="event-summary">
          <h2 id="overview-event-title">{match ? `${match.home} – ${match.away}` : 'Trận chung kết'}</h2>
          <p>Chung kết World Cup 2026, sân MetLife</p>
        </div>
        <Button onClick={onBook}>Đặt vé</Button>
      </section>

      {error && <div className="retry">
        <ErrorNotice message={overview ? `${error} Số liệu bên dưới chưa được cập nhật.` : error} />
        <Button variant="outline" onClick={() => void refresh()}>Tải lại số liệu</Button>
      </div>}

      <div className="overview-main">
        <section className="overview-panel" aria-labelledby="overview-mine">
          <h2 id="overview-mine">Vé của tôi</h2>
          {featured && <div className="overview-featured">
            <div className="ticket-stub-frame">
              <TicketStub hold={featured.hold} offers={offers} inventory={inventory}
                timer={featured.hold.status === 'HELD' && featured.hold.remaining_ms != null
                  ? <HoldCountdown deadline={featured.receivedAt + featured.hold.remaining_ms} /> : null} />
            </div>
            <Button variant="outline" onClick={() => onLookup(featured.hold.hold_id)}>
              {featured.hold.status === 'HELD' ? 'Mở vé để xác nhận' : 'Mở lượt chờ'}
            </Button>
          </div>}
          {(others.length > 0 || !featured) && <MyTicketList tickets={others} offers={offers} onOpen={onLookup} />}
        </section>

        <div className="overview-side">
          <section className="overview-panel" aria-labelledby="overview-sales">
            <h2 id="overview-sales">Tình trạng bán vé</h2>
            {!overview && !error && <p role="status" className="overview-empty">Đang tải số liệu…</p>}
            {overview && totals && <>
              <ul className="tier-list">
                {byTier(overview.sections, offers).map(([name, tier]) => (
                  <li key={name}>
                    <span>{name}</span>
                    <span className="tier-bar" aria-hidden="true">
                      <i data-part="confirmed" style={{ width: `${tier.confirmed / tier.capacity * 100}%` }} />
                      <i data-part="held" style={{ width: `${tier.held / tier.capacity * 100}%` }} />
                    </span>
                    <span className="tier-count">còn {tier.available}/{tier.capacity}</span>
                  </li>
                ))}
              </ul>
              <dl className="overview-totals">
                {totals.map(([part, label, value]) => (
                  <div key={part} data-part={part}><dt>{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
            </>}
          </section>

          {overview && <div className="overview-panel overview-live">
            <section aria-labelledby="overview-next">
              <h2 id="overview-next">Sắp hết hạn</h2>
              {next ? <div className="overview-next">
                {next.remaining_ms != null
                  ? <HoldCountdown key={next.hold_id} deadline={data.receivedAt + next.remaining_ms} />
                  : <strong>Phút {next.expires_at}</strong>}
                <Button variant="link" onClick={() => onLookup(next.hold_id)}>
                  Mã {next.hold_id} · {sectionLabel(offers, next.section_id)}
                </Button>
              </div> : <p className="overview-empty">Không có lượt nào đang giữ.</p>}
            </section>

            <section aria-labelledby="overview-queues">
              <h2 id="overview-queues">Hàng chờ theo khu</h2>
              {queues.length ? <ul className="ticket-list">
                {queues.map(section => {
                  const offer = offers.find(item => item.sectionId === section.section_id)
                  return <li key={section.section_id}>
                    <button type="button" disabled={!offer} onClick={() => offer && onShowSection(offer.stadiumSection)}>
                      <span>{sectionLabel(offers, section.section_id)}</span>
                      <strong>{section.waiting} người chờ</strong>
                      <ArrowRight aria-hidden="true" />
                    </button>
                  </li>
                })}
              </ul> : <p className="overview-empty">Chưa khu nào có người chờ.</p>}
            </section>
          </div>}
        </div>
      </div>

      {overview && <section className="overview-panel overview-recent" aria-labelledby="overview-recent">
          <h2 id="overview-recent">Lượt tạo gần đây</h2>
          {overview.recent.length ? <ul className="ticket-list">
            {overview.recent.map(item => (
              <li key={item.hold_id}>
                <button type="button" onClick={() => onLookup(item.hold_id)}>
                  <span>Mã {item.hold_id} · {sectionLabel(offers, item.section_id)}</span>
                  <Badge variant="outline">{statusLabels[item.status] ?? item.status}</Badge>
                </button>
              </li>
            ))}
          </ul> : <p className="overview-empty">Chưa có lượt giữ nào. Bấm Đặt vé để giữ lượt đầu tiên.</p>}
          {Boolean(overview.totals.cancelled || overview.totals.expired) &&
            <p className="overview-empty">Đã đóng: {overview.totals.cancelled} lượt hủy, {overview.totals.expired} lượt hết hạn.</p>}
        </section>}
    </div>
  )
}
