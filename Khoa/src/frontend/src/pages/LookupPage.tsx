// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Trang tra mã vé

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { Inventory, TicketsClient } from '../api/tickets'
import type { loadCatalog } from '../api/catalog'
import { ErrorNotice } from '../components/ErrorNotice'
import { CancelButton } from '../components/CancelButton'
import { HoldDetails } from '../components/HoldDetails'
import { MyTicketList } from '../components/MyTicketList'
import { TicketLocationMap } from '../components/StadiumSeatMap'
import { zoneOf } from '../data/demo-seats'
import type { SeatOffer } from '../data/demo-seats'
import type { useLookup } from '../hooks/useLookup'
import type { OwnedTicket } from '../hooks/useMyTickets'

type Catalog = Awaited<ReturnType<typeof loadCatalog>>

type Props = {
  tickets: TicketsClient
  mock: boolean
  lookup: ReturnType<typeof useLookup>
  offers: readonly SeatOffer[]
  geometry?: Catalog['stadium']['geometry']
  inventory: Inventory | null
  myTickets: OwnedTicket[]
  openTicket: (holdId: number) => void
}

export function LookupPage({ tickets, mock, lookup, offers, geometry, inventory, myTickets, openTicket }: Props) {
  const {
    lookupId, setLookupId, lookupToken, setLookupToken, lookupResult, lookupError,
    lookingUp, updatingHold, promoted, lookupDeadline, needsToken, enteredToken,
    submitLookup, showHold, updateLookup,
  } = lookup
  const lookupOffer = lookupResult && offers.find(offer => offer.sectionId === lookupResult.section_id)
  // Chỉ lượt đã được cấp chỗ ở khu ghế đơn mới có ghế cụ thể.
  const lookupSeated = Boolean(lookupResult && lookupResult.expires_at !== null && !zoneOf(inventory, lookupResult.section_id))

  return (
    <div className="ticket-lookup-layout">
      <Card className="single-card ticket-lookup-card">
        <CardContent>
          <form onSubmit={submitLookup}>
            <Field>
              <FieldLabel htmlFor="hold-id">Mã giữ vé</FieldLabel>
              <Input id="hold-id" name="hold-id" inputMode="numeric" autoComplete="off" required value={lookupId} disabled={lookingUp || updatingHold}
                onChange={event => setLookupId(event.target.value)} />
            </Field>
            <Button type="submit" disabled={lookingUp || updatingHold}>{lookingUp ? 'Đang tra mã…' : 'Tra mã'}</Button>
          </form>
          {lookupResult && <HoldDetails hold={lookupResult} offers={offers} inventory={inventory} deadline={mock ? undefined : lookupDeadline} expanded />}
          {tickets.operations && lookupResult && ['HELD', 'WAITING'].includes(lookupResult.status) && (
            <div className="ticket-lookup-actions">
              {needsToken && <Field>
                <FieldLabel htmlFor="hold-token">Mã bí mật</FieldLabel>
                <Input id="hold-token" autoComplete="off" spellCheck={false} value={lookupToken}
                  disabled={updatingHold} onChange={event => setLookupToken(event.target.value)} />
                <FieldDescription>Lượt này được tạo trên trình duyệt khác. Nhập mã bí mật để thao tác.</FieldDescription>
              </Field>}
              {lookupResult.status === 'HELD' && <Button type="button" disabled={updatingHold || lookupDeadline === null || needsToken && !enteredToken}
                onClick={() => updateLookup('confirm')}>Xác nhận vé</Button>}
              <CancelButton key={lookupResult.hold_id} variant="outline" disabled={updatingHold || needsToken && !enteredToken}
                onConfirm={() => updateLookup('cancel')}>{lookupResult.status === 'WAITING' ? 'Hủy lượt chờ' : 'Hủy lượt giữ'}</CancelButton>
            </div>
          )}
          {updatingHold && <p role="status">Đang cập nhật lượt…</p>}
          {lookupError && <ErrorNotice message={lookupError} />}
          {!lookupResult && <section className="lookup-mine" aria-labelledby="lookup-mine">
            <h2 id="lookup-mine">Vé của tôi</h2>
            <MyTicketList tickets={myTickets} offers={offers} onOpen={openTicket} />
          </section>}
          {promoted && <div className="ticket-promotion" role="status">
            Vé được cấp lại cho <Button variant="link" className="clock-ticket-link"
              onClick={() => showHold(promoted)}>mã {promoted.hold_id}</Button> · Hạn phút {promoted.expires_at}
          </div>}
        </CardContent>
      </Card>
      {lookupOffer && geometry && lookupResult && (
        <Card className="ticket-location-card">
          <CardHeader>
            <CardTitle><h2>{lookupSeated ? 'Vị trí ghế trên sơ đồ MetLife' : 'Phân khu trên sơ đồ MetLife'}</h2></CardTitle>
            <p>Phân khu {lookupOffer.stadiumSection}
              {lookupSeated && ` · Hàng ${lookupOffer.row}${lookupOffer.number != null ? ` · Ghế ${lookupOffer.number}` : ''}`}
              {lookupResult.status === 'WAITING' && ' · Chờ cấp vé'}
            </p>
          </CardHeader>
          <CardContent><TicketLocationMap geometry={geometry} offer={lookupOffer} assigned={lookupSeated} /></CardContent>
        </Card>
      )}
    </div>
  )
}
