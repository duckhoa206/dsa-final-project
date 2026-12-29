// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Chọn vị trí vé demo

import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ArrowDownUp, ChevronLeft } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { formatOfferPrice, zoneOf } from '@/data/demo-seats'
import type { SeatOffer } from '@/data/demo-seats'
import type { Inventory } from '../api/tickets'

type OfferProps = {
  inventory: Inventory | null
  seatOffers: readonly SeatOffer[]
  active: SeatOffer | null
  holding: boolean
  held?: boolean
  // Đã có lượt giữ thì tấm vé thay cho phần tóm tắt ghế.
  hasTicket?: boolean
  onPreview: (stadiumSection: string | null) => void
  onOpen: (offer: SeatOffer) => void
  onBack: () => void
  children?: ReactNode
}

function available(offer: SeatOffer, inventory: Inventory | null) {
  return Boolean(offer.sectionId && inventory?.sections.some(section => section.section_id === offer.sectionId && section.available > 0))
}

function offerStatus(offer: SeatOffer, inventory: Inventory | null) {
  if (!offer.sectionId) return 'Giá tham khảo'
  if (!inventory) return 'Chưa có dữ liệu vé'
  const section = inventory.sections.find(entry => entry.section_id === offer.sectionId)
  if (!section) return 'Giá tham khảo'
  if (section.capacity > 1) return section.available > 0
    ? `Còn ${section.available}/${section.capacity} vé` : `Hết ${section.capacity} vé`
  return section.available > 0 ? 'Còn 1 vé' : 'Hết vé'
}

export function TicketOffers({ inventory, seatOffers, active, holding, held, hasTicket, onPreview, onOpen, onBack, children }: OfferProps) {
  const [lowestFirst, setLowestFirst] = useState(true)
  const [onlyOpen, setOnlyOpen] = useState(false)
  const list = useRef<HTMLUListElement>(null)
  const detailHeading = useRef<HTMLHeadingElement>(null)
  const lastOffer = useRef<string | null>(null)
  const scrollOffset = useRef(0)
  const offers = [...seatOffers].sort((a, b) => lowestFirst ? a.priceCents - b.priceCents : b.priceCents - a.priceCents)
  const shown = onlyOpen ? offers.filter(offer => available(offer, inventory)) : offers
  const availableCount = offers.reduce((sum, offer) =>
    sum + (inventory?.sections.find(section => section.section_id === offer.sectionId)?.available ?? 0), 0)
  const activeZone = zoneOf(inventory, active?.sectionId)

  useLayoutEffect(() => {
    if (active) {
      lastOffer.current = active.id
      detailHeading.current?.focus()
    } else if (list.current && lastOffer.current) {
      list.current.scrollTop = scrollOffset.current
      const row = list.current.querySelector<HTMLButtonElement>(`[data-offer-id="${lastOffer.current}"]`)
      row?.focus({ preventScroll: true })
    }
  }, [active])

  return (
    <Card className="ticket-offers" data-detail={Boolean(active)} aria-labelledby="ticket-offers-heading">
      {active ? (
        <>
          <CardHeader className="panel-header offer-heading">
            <Button variant="ghost" size="icon" type="button" aria-label="Về danh sách vé" disabled={holding} onClick={onBack}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <CardTitle><h2 ref={detailHeading} id="ticket-offers-heading" tabIndex={-1}>Chi tiết vé</h2></CardTitle>
          </CardHeader>
          {(!hasTicket || held) && <div className="offer-detail">
            {hasTicket ? (
              held && <p className="offer-held">{activeZone ? 'Bạn đang giữ vé' : 'Bạn đang giữ ghế'}</p>
            ) : (
              <>
                <dl className="offer-seat">
                  <div><dt>Phân khu</dt><dd>{active.stadiumSection}</dd></div>
                  {activeZone ? <div><dt>Loại vé</dt><dd>Theo khu</dd></div> : <>
                    <div><dt>Hàng</dt><dd>{active.row}</dd></div>
                    {active.number != null && <div><dt>Ghế</dt><dd>{active.number}</dd></div>}
                  </>}
                </dl>
                <div className="offer-detail-meta">
                  <strong>Vé tiêu chuẩn</strong>
                  <Badge variant="outline">{offerStatus(active, inventory)}</Badge>
                </div>
                {available(active, inventory) && (
                  <p className="offer-selection-hint">Bấm lại ghế trên sơ đồ để bỏ chọn.</p>
                )}
              </>
            )}
          </div>}
          <div className="offer-footer">
            {!hasTicket && <div className="offer-total"><span>Tạm tính, 1 vé</span><strong>{formatOfferPrice(active.priceCents)}</strong></div>}
            {children}
          </div>
        </>
      ) : (
        <>
          <CardHeader className="panel-header offer-title">
            <div>
              <CardTitle><h2 id="ticket-offers-heading">Danh sách vé</h2></CardTitle>
              <p>{shown.length} vị trí{inventory ? ` · ${availableCount} vé demo` : ''}</p>
            </div>
            <div className="offer-controls">
              <Button className="offer-filter" variant="outline" size="sm" type="button" aria-pressed={onlyOpen}
                onClick={() => {
                  setOnlyOpen(current => !current)
                  if (list.current) list.current.scrollTop = 0
                }}>Còn vé</Button>
              <Button className="offer-sort" variant="ghost" type="button" onClick={() => {
                setLowestFirst(current => !current)
                if (list.current) list.current.scrollTop = 0
              }}>
                <ArrowDownUp aria-hidden="true" />{lowestFirst ? 'Giá thấp trước' : 'Giá cao trước'}
              </Button>
            </div>
          </CardHeader>
          <ul ref={list} className="offer-list" tabIndex={0} aria-label="Danh sách vị trí vé"
            onScroll={event => { scrollOffset.current = event.currentTarget.scrollTop }}
            onMouseLeave={() => onPreview(null)}>
            {shown.map(offer => (
              <li key={offer.id}>
                <button className="offer-row" type="button" data-offer-id={offer.id}
                  onMouseEnter={() => onPreview(offer.stadiumSection)}
                  onFocus={() => onPreview(offer.stadiumSection)}
                  onBlur={() => onPreview(null)}
                  onClick={() => onOpen(offer)}>
                  <span className="offer-row-details">
                    <strong>Khu {offer.stadiumSection} · {zoneOf(inventory, offer.sectionId) ? 'Vé theo khu' : `Hàng ${offer.row}`}</strong>
                    <small>Tầng {offer.stadiumSection[0]} · <span data-open={available(offer, inventory)}>{offerStatus(offer, inventory)}</span></small>
                  </span>
                  <strong className="offer-price">{formatOfferPrice(offer.priceCents)}</strong>
                </button>
              </li>
            ))}
          </ul>
          {!shown.length && <p className="offer-list-note">Không còn vé nào. Bỏ lọc <strong>Còn vé</strong> để đăng ký chờ.</p>}
          <p className="offer-list-note">Giá USD mô phỏng theo tầng khán đài. Vị trí đã hết vé vẫn đăng ký chờ được.</p>
        </>
      )}
    </Card>
  )
}
