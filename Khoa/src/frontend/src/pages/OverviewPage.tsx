// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Trang tổng quan hoạt động giữ vé

import { ArrowRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { TicketsClient } from '../api/tickets'
import { ErrorNotice } from '../components/ErrorNotice'
import { HoldCountdown } from '../components/HoldCountdown'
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
  myTickets: OwnedTicket[]
  onBook: () => void
  onShowSection: (stadiumSection: string) => void
  onLookup: (holdId: number) => void
}

export function OverviewPage({ tickets, match, offers, myTickets, onBook, onShowSection, onLookup }: Props) {
  const { data, error, refresh } = useOverview(tickets)
  const overview = data?.overview
  const next = overview?.next_expiring
  const queues = overview?.sections.filter(section => section.waiting > 0) ?? []
  const totals = overview && [
    ['Còn trống', overview.totals.available, `trên ${overview.totals.capacity} vé`],
    ['Đang giữ', overview.totals.held, 'chờ xác nhận'],
    ['Đã xác nhận', overview.totals.confirmed, 'vé đã chốt'],
    ['Đang chờ', overview.totals.waiting, 'lượt trong hàng'],
  ] as const

  return (
    <div className="overview">
      <section className="overview-panel overview-event" aria-labelledby="overview-event-title">
        <div>
          <p>FIFA World Cup 2026 · Chung kết · Sân MetLife</p>
          <h2 id="overview-event-title">{match ? `${match.home} – ${match.away}` : 'Trận chung kết'}</h2>
        </div>
        <Button onClick={onBook}>Đặt vé</Button>
      </section>

      {error && <div className="retry">
        <ErrorNotice message={overview ? `${error} Số liệu bên dưới chưa được cập nhật.` : error} />
        <Button variant="outline" onClick={() => void refresh()}>Tải lại số liệu</Button>
      </div>}
      {!overview && !error && <p role="status">Đang tải số liệu…</p>}

      {overview && totals && <>
        <dl className="overview-panel overview-totals">
          {totals.map(([label, value, note]) => (
            <div key={label}><dt>{label}</dt><dd>{value}</dd><small>{note}</small></div>
          ))}
        </dl>

        <div className="overview-panel overview-split">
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
            {queues.length ? <ul className="overview-list">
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
        </div>

        <div className="overview-panel overview-split">
        <section aria-labelledby="overview-mine">
          <h2 id="overview-mine">Vé của tôi</h2>
          {myTickets.length ? <ul className="overview-list">
            {myTickets.map(({ hold, receivedAt }) => (
              <li key={hold.hold_id}>
                <button type="button" onClick={() => onLookup(hold.hold_id)}>
                  <span>Mã {hold.hold_id} · {sectionLabel(offers, hold.section_id)}</span>
                  {hold.status === 'HELD' && hold.remaining_ms != null &&
                    <HoldCountdown deadline={receivedAt + hold.remaining_ms} />}
                  <Badge variant="outline">{statusLabels[hold.status] ?? hold.status}</Badge>
                  <ArrowRight aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul> : <p className="overview-empty">Vé bạn giữ trên trình duyệt này sẽ hiện ở đây.</p>}
        </section>
        <section className="overview-recent" aria-labelledby="overview-recent">
          <h2 id="overview-recent">Lượt tạo gần đây</h2>
          {overview.recent.length ? <ul className="overview-list">
            {overview.recent.map(item => (
              <li key={item.hold_id}>
                <button type="button" onClick={() => onLookup(item.hold_id)}>
                  <span>Mã {item.hold_id} · {sectionLabel(offers, item.section_id)}</span>
                  <Badge variant="outline">{statusLabels[item.status] ?? item.status}</Badge>
                  <ArrowRight aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul> : <p className="overview-empty">Chưa có lượt giữ nào. Bấm Đặt vé để giữ lượt đầu tiên.</p>}
          {Boolean(overview.totals.cancelled || overview.totals.expired) &&
            <p className="overview-note">Đã đóng: {overview.totals.cancelled} lượt hủy, {overview.totals.expired} lượt hết hạn.</p>}
        </section>
        </div>
      </>}
    </div>
  )
}
