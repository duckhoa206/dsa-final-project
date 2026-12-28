// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Trang đặt vé trận chung kết

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import type { Inventory, TicketsClient } from '../api/tickets'
import type { loadCatalog } from '../api/catalog'
import { BookingShortcuts } from '../components/BookingOverview'
import { BookingSteps } from '../components/BookingSteps'
import { ErrorNotice } from '../components/ErrorNotice'
import { HoldDetails } from '../components/HoldDetails'
import type { Page } from '../components/SidebarNavigation'
import { StadiumSeatMap } from '../components/StadiumSeatMap'
import { TicketOffers } from '../components/TicketOffers'
import { SchedulePreview } from '../components/TournamentSchedule'
import { sectionLabel } from '../data/demo-seats'
import type { SeatOffer } from '../data/demo-seats'
import type { knockoutMatches } from '../data/world-cup'
import type { useBooking } from '../hooks/useBooking'
import type { OwnedTicket } from '../hooks/useMyTickets'
import type { Hold } from '../api/tickets'

type Catalog = Awaited<ReturnType<typeof loadCatalog>>

type Props = {
  tickets: TicketsClient
  mock: boolean
  booking: ReturnType<typeof useBooking>
  chosenMatch: (typeof knockoutMatches)[number]
  fixtures: typeof knockoutMatches
  offers: readonly SeatOffer[]
  geometry?: Catalog['stadium']['geometry']
  pitchPhoto?: Catalog['stadium']['pitch_photo']
  inventory: Inventory | null
  inventoryError: string
  loading: boolean
  refreshInventory: () => Promise<void>
  navigate: (page: Page) => void
  showHold: (hold: Hold) => void
  waiting: OwnedTicket[]
  openTicket: (holdId: number) => void
}

export function BookingPage({ tickets, mock, booking, chosenMatch, fixtures, offers, geometry, pitchPhoto,
  inventory, inventoryError, loading, refreshInventory, navigate, showHold, waiting, openTicket }: Props) {
  const {
    activeOffer, previewSection, setPreviewSection, customerField, customerId, setCustomerId,
    reviewing, setReviewing, holdDeadline, sending, holdError, setHoldError,
    sectionId, selected, activeHold, bookingStep, canWait, canHold,
    receiveBookingHold, openOffer, selectSection, submitHold, confirmBooking, chooseBookingStep,
  } = booking
  const remainingSeats = inventory && !inventoryError
    ? inventory.sections.reduce((sum, section) => sum + section.available, 0)
    : null
  const configuredSectionIds = new Set(inventory?.sections.map(section => section.section_id))
  const bookableAreas = new Set(offers.filter(offer => configuredSectionIds.has(offer.sectionId ?? '')).map(offer => offer.stadiumSection))
  const openSectionIds = new Set(inventory?.sections.filter(section => section.available > 0).map(section => section.section_id))
  const openAreas = new Set(offers.filter(offer => offer.sectionId && openSectionIds.has(offer.sectionId)).map(offer => offer.stadiumSection))

  return (
    <>
      <section className="event" aria-labelledby="event-title">
        <div className="event-summary">
          <p>FIFA World Cup 2026 · Chung kết</p>
          <h2 id="event-title">{chosenMatch.home} – {chosenMatch.away}</h2>
          <p>02:00 · 20/07/2026 (giờ Việt Nam) · Sân MetLife</p>
        </div>
        <dl className="event-stats">
          <div><dt>Vé còn lại</dt><dd>{remainingSeats ?? '—'} <small>vé</small></dd></div>
          <div>
            <dt>Khu còn vé</dt>
            <dd>{remainingSeats !== null && inventory ? openAreas.size : '—'}
              {inventory && !inventoryError && <small>/{bookableAreas.size} khu</small>}
            </dd>
          </div>
        </dl>
      </section>
      <BookingSteps current={bookingStep}
        reachable={activeHold?.status === 'CONFIRMED' ? 3 : activeHold?.status === 'HELD' ? 2 : 1}
        onStep={chooseBookingStep} />
      {waiting.length > 0 && <p className="waiting-strip">Bạn đang chờ:
        {waiting.map(({ hold }) => <Button key={hold.hold_id} variant="link" onClick={() => openTicket(hold.hold_id)}>
          mã {hold.hold_id} · {sectionLabel(offers, hold.section_id)}
        </Button>)}
      </p>}
      <div className="booking-grid">
        <Card className="map-panel">
          <CardHeader className="panel-header">
            <CardTitle><h2>Sơ đồ khán đài</h2></CardTitle>
          </CardHeader>
          <CardContent className="map-content">
            {inventoryError && (
              <div className="retry">
                <ErrorNotice message={inventoryError} />
                <Button variant="outline" disabled={loading} onClick={refreshInventory}>Tải lại sơ đồ</Button>
              </div>
            )}
            {loading && !inventory && <p role="status">Đang tải sơ đồ…</p>}
            {geometry && <StadiumSeatMap geometry={geometry} offers={offers} inventory={inventoryError ? null : inventory}
              selectedSection={sectionId ?? ''} previewSection={previewSection} focusedOffer={activeOffer}
              heldSection={activeHold?.status === 'HELD' ? sectionId : undefined}
              allowWaitlist={Boolean(tickets.operations)} pitchPhoto={pitchPhoto}
              disabled={sending || loading || Boolean(inventoryError)} onSelect={selectSection} />}
          </CardContent>
        </Card>
        <TicketOffers seatOffers={offers} inventory={inventoryError ? null : inventory} active={activeOffer} holding={sending}
          held={activeHold?.status === 'HELD'}
          onPreview={setPreviewSection} onOpen={offer => void openOffer(offer)} onBack={() => void openOffer(null)}>
          {activeOffer && (
            <>
              {sending && <p role="status">Đang cập nhật lượt giữ…</p>}
              {activeHold && (
                <div className="booking-result">
                  <HoldDetails hold={activeHold} offers={offers} inventory={inventory} deadline={mock ? undefined : holdDeadline} />
                  {activeHold.status === 'HELD' && tickets.operations && (reviewing ? (
                    <>
                      <Button type="button" disabled={sending || holdDeadline === null} onClick={() => void confirmBooking()}>Xác nhận vé</Button>
                      <Button variant="outline" type="button" disabled={sending}
                        onClick={() => void openOffer(null)}>Hủy lượt giữ</Button>
                    </>
                  ) : (
                    <Button type="button" disabled={sending} onClick={() => setReviewing(true)}>Tiếp tục</Button>
                  ))}
                  {activeHold.status === 'EXPIRED' && <Button type="button" variant="outline"
                    disabled={sending} onClick={() => void openOffer(activeOffer)}>Chọn lại vé này</Button>}
                  {activeHold.status === 'CONFIRMED' && <Button variant="outline" type="button"
                    onClick={() => showHold(activeHold)}>Tra vé</Button>}
                  {activeHold.status === 'WAITING' && <Button variant="ghost" type="button"
                    onClick={() => receiveBookingHold(null)}>Nhập mã khách khác</Button>}
                </div>
              )}
              {holdError && !(!activeHold && (canWait || mock && selected?.available)) && <ErrorNotice message={holdError} />}
              {!activeHold && tickets.operations && Boolean(selected?.available) && holdError &&
                <Button variant="outline" type="button" disabled={sending} onClick={() => void openOffer(activeOffer)}>Thử giữ ghế lại</Button>}
              {!activeHold && (canWait || mock && Boolean(selected?.available)) && !inventoryError && (
                <form className="offer-hold-form" onSubmit={submitHold}>
                  <Field>
                    <FieldLabel htmlFor="customer">Mã khách</FieldLabel>
                    <Input ref={customerField} id="customer" value={customerId} placeholder="Ví dụ: khoa01" aria-invalid={Boolean(holdError)} aria-describedby={holdError ? 'customer-help customer-error' : 'customer-help'}
                      autoComplete="off" disabled={sending}
                      onChange={event => { setCustomerId(event.target.value); setHoldError('') }} />
                    <FieldDescription id="customer-help">
                      Bạn tự đặt mã để hệ thống nhận diện lượt giữ chỗ của bạn.
                    </FieldDescription>
                    <FieldError id="customer-error">{holdError}</FieldError>
                  </Field>
                  <Button className="offer-hold" type="submit" disabled={!canHold}>
                    {sending ? 'Đang gửi…' : canWait ? 'Đăng ký chờ' : 'Đặt vé'}
                  </Button>
                </form>
              )}
            </>
          )}
        </TicketOffers>
      </div>
      <div className="dashboard-lower">
        <SchedulePreview matches={fixtures} onOpenSchedule={() => navigate('schedule')} />
        <BookingShortcuts onLookup={() => navigate('lookup')} onHelp={() => navigate('help')} />
      </div>
    </>
  )
}
