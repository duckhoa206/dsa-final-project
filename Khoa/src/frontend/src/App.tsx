// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Danh mục World Cup 2026 cho đồ án DSA

import { AccountAvatar } from './components/AccountAvatar'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { ArrowLeft, CalendarDays, ChevronLeft, Menu, Settings, Ticket } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { errorMessage, liveTickets } from './api/tickets'
import type { Hold, Inventory, Release, TicketsClient } from './api/tickets'
import { storedToken } from '@/lib/my-tickets'
import { BackgroundGradientAnimation } from '@/components/ui/background-gradient-animation'
import { SettingsPage } from './components/SettingsPage'
import { readBackgroundSettings, saveBackgroundSettings } from '@/lib/background-settings'
import { BookingShortcuts } from './components/BookingOverview'
import { BookingSteps } from './components/BookingSteps'
import { HoldCountdown } from './components/HoldCountdown'
import { SchedulePreview, TournamentSchedule } from './components/TournamentSchedule'
import { FifaStatistics } from './components/FifaStatistics'
import { TournamentDetails } from './components/TournamentDetails'
import { finalMatchNumber, finalStandings, knockoutMatches, tournamentLeaderboards, tournamentTotals } from './data/world-cup'
import { pages, SidebarNavigation, useSidebarDock } from './components/SidebarNavigation'
import type { Page } from './components/SidebarNavigation'
import { StadiumSeatMap, TicketLocationMap } from './components/StadiumSeatMap'
import { ToolbarActions } from './components/ToolbarActions'
import { TicketChat } from './components/TicketChat'
import { TicketOffers } from './components/TicketOffers'
import { formatOfferPrice, seatOffers, zoneOf } from './data/demo-seats'
import mockGeometry from '@/assets/stadium-sections.json'
import { loadCatalog } from './api/catalog'
import type { SeatOffer } from './data/demo-seats'

type AppProps = { tickets?: TicketsClient; mock?: boolean }
type Theme = 'light' | 'dark'
const themeKey = 'dsa-ticket-theme'

function readTheme(): Theme {
  try {
    return window.localStorage.getItem(themeKey) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

const statusLabels: Record<string, string> = {
  HELD: 'Đang giữ chỗ', CONFIRMED: 'Đã xác nhận', WAITING: 'Đang chờ',
  CANCELLED: 'Đã hủy', EXPIRED: 'Đã hết hạn',
}

function ErrorNotice({ message }: { message: string }) {
  return <Alert variant="destructive"><AlertDescription>{message}</AlertDescription></Alert>
}

function HoldDetails({ hold, offers, inventory, deadline, expanded = false }: {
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

export default function App({ tickets = liveTickets, mock = false }: AppProps) {
  const [theme, setTheme] = useState<Theme>(readTheme)
  const [backgroundSettings, setBackgroundSettings] = useState(readBackgroundSettings)
  const gradient = backgroundSettings.gradient
  const [page, setPage] = useState<Page>('schedule')
  const [detailSection, setDetailSection] = useState<string>()
  const pageHeading = useRef<HTMLHeadingElement>(null)
  const [scheduleQuery, setScheduleQuery] = useState('')
  const [chosenMatchNumber, setChosenMatchNumber] = useState<number | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const sidebar = useRef<HTMLElement>(null)
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 1280)
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadCatalog>> | null>(null)
  const [catalogError, setCatalogError] = useState('')
  const [catalogAttempt, setCatalogAttempt] = useState(0)
  const [inventory, setInventory] = useState<Inventory | null>(null)
  const [activeOffer, setActiveOffer] = useState<SeatOffer | null>(null)
  const [previewSection, setPreviewSection] = useState<string | null>(null)
  const holdPending = useRef(false)
  const lookupPending = useRef(false)
  const customerField = useRef<HTMLInputElement>(null)
  const [customerId, setCustomerId] = useState('')
  const [hold, setHold] = useState<Hold | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [holdDeadline, setHoldDeadline] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [inventoryError, setInventoryError] = useState('')
  const [holdError, setHoldError] = useState('')
  const [lookupId, setLookupId] = useState('')
  const [lookupToken, setLookupToken] = useState('')
  const [lookupResult, setLookupResult] = useState<Hold | null>(null)
  const [lookupError, setLookupError] = useState('')
  const [lookingUp, setLookingUp] = useState(false)
  const [updatingHold, setUpdatingHold] = useState(false)
  const [promoted, setPromoted] = useState<Hold | null>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      window.localStorage.setItem(themeKey, theme)
    } catch {
      // The toggle still works when browser storage is unavailable.
    }
  }, [theme])

  useEffect(() => { saveBackgroundSettings(backgroundSettings) }, [backgroundSettings])

  useSidebarDock(sidebar, collapsed)

  useEffect(() => {
    if (page === 'settings' || page === 'standings' || page.endsWith('statistics')) {
      pageHeading.current?.focus({ preventScroll: true })
    }
  }, [page])

  const latestInventory = useRef(0)
  const refreshInventory = useCallback(async () => {
    const request = ++latestInventory.current
    setLoading(true)
    setInventoryError('')
    try {
      const next = await tickets.listSections()
      if (request === latestInventory.current) setInventory(next)
    } catch (error) {
      if (request === latestInventory.current) setInventoryError(errorMessage(error))
    } finally {
      if (request === latestInventory.current) setLoading(false)
    }
  }, [tickets])

  useEffect(() => { void refreshInventory() }, [refreshInventory])
  useEffect(() => {
    if (mock) return
    const request = new AbortController()
    setCatalogError('')
    loadCatalog(request.signal).then(
      data => { if (!request.signal.aborted) setCatalog(data) },
      () => { if (!request.signal.aborted) setCatalogError('Không tải được danh mục World Cup.') },
    )
    return () => request.abort()
  }, [mock, catalogAttempt])

  useEffect(() => {
    if (page !== 'booking' || mock || sending) return
    let cancelled = false
    const timer = window.setInterval(() => {
      if (document.hidden) return
      const request = latestInventory.current
      void tickets.listSections().then(next => {
        if (!cancelled && request === latestInventory.current) {
          setInventory(next)
          setInventoryError('')
        }
      }).catch(() => undefined)
    }, 5000)
    return () => {
      window.clearInterval(timer)
      cancelled = true
    }
  }, [page, mock, sending, tickets])

  const fixtures = mock ? knockoutMatches : catalog?.matches ?? []
  const statistics = mock
    ? { standings: finalStandings, totals: tournamentTotals, leaderboards: tournamentLeaderboards }
    : catalog?.statistics
  const chosenMatch = fixtures.find(match => match.number === chosenMatchNumber)
  const offers = mock ? seatOffers : catalog?.stadium.offers ?? []
  const geometry = mock ? mockGeometry : catalog?.stadium.geometry
  const pitchPhoto = catalog?.stadium.pitch_photo
  const sectionId = activeOffer?.sectionId
  const selected = inventory?.sections.find(section => section.section_id === sectionId)
  const activeHold = hold?.section_id === sectionId ? hold : null
  const bookingStep = !chosenMatch ? 0 : activeHold?.status === 'CONFIRMED' ? 3
    : reviewing && activeHold?.status === 'HELD' ? 2 : 1
  const lookupDeadline = useMemo(() => lookupResult?.status === 'HELD' && lookupResult.remaining_ms != null
    ? Date.now() + lookupResult.remaining_ms : null, [lookupResult])
  useEffect(() => {
    if (page !== 'lookup' || lookupDeadline === null || !lookupResult) return
    const id = lookupResult.hold_id
    let cancelled = false
    let retry: number
    async function updateStatus() {
      if (lookupPending.current) {
        retry = window.setTimeout(updateStatus, 1000)
        return
      }
      try {
        const next = await tickets.lookupHold(String(id))
        if (!cancelled) setLookupResult(current => current === lookupResult ? next : current)
      } catch {
        if (!cancelled) retry = window.setTimeout(updateStatus, 3000)
      }
    }
    const timeout = window.setTimeout(updateStatus, Math.max(200, lookupDeadline - Date.now() + 150))
    return () => { cancelled = true; window.clearTimeout(timeout); window.clearTimeout(retry) }
  }, [lookupResult, lookupDeadline, page, tickets])

  // Lượt có mã bí mật mà trình duyệt này không lưu thì phải nhập tay.
  const needsToken = Boolean(lookupResult?.requires_token && !storedToken(lookupResult.hold_id))
  const enteredToken = needsToken ? lookupToken.trim().toLowerCase() : undefined
  useEffect(() => { setLookupToken('') }, [lookupResult?.hold_id])
  const lookupOffer = lookupResult && offers.find(offer => offer.sectionId === lookupResult.section_id)
  // Chỉ lượt đã được cấp chỗ ở khu ghế đơn mới có ghế cụ thể.
  const lookupSeated = Boolean(lookupResult && lookupResult.expires_at !== null && !zoneOf(inventory, lookupResult.section_id))
  const remainingSeats = inventory && !inventoryError
    ? inventory.sections.reduce((sum, section) => sum + section.available, 0)
    : null
  const configuredSectionIds = new Set(inventory?.sections.map(section => section.section_id))
  const bookableAreas = new Set(offers.filter(offer => configuredSectionIds.has(offer.sectionId)).map(offer => offer.stadiumSection))
  const openSectionIds = new Set(inventory?.sections.filter(section => section.available > 0).map(section => section.section_id))
  const openAreas = new Set(offers.filter(offer => offer.sectionId && openSectionIds.has(offer.sectionId)).map(offer => offer.stadiumSection))
  const canWait = Boolean(tickets.operations && selected?.available === 0)
  const canHold = !sending && !loading && !inventoryError && (Boolean(selected?.available) || canWait)

  function receiveBookingHold(result: Hold | null) {
    setHold(result)
    setHoldDeadline(result?.remaining_ms == null ? null : Date.now() + result.remaining_ms)
  }

  useEffect(() => {
    if (!hold || sending || (hold.status !== 'HELD' && hold.status !== 'WAITING')) return
    let cancelled = false
    let timer: number
    const delay = hold.status === 'WAITING' ? 3000
      : holdDeadline === null ? 3000 : Math.max(250, holdDeadline - Date.now() + 150)

    async function checkStatus() {
      try {
        const next = await tickets.lookupHold(String(hold!.hold_id))
        if (cancelled) return
        if (next.status !== hold!.status || next.remaining_ms != null && holdDeadline === null) {
          receiveBookingHold(next)
          void refreshInventory()
          return
        }
      } catch {
        if (cancelled) return
      }
      timer = window.setTimeout(checkStatus, 3000)
    }

    timer = window.setTimeout(checkStatus, delay)
    return () => { cancelled = true; window.clearTimeout(timer) }
  }, [hold, holdDeadline, refreshInventory, sending, tickets])

  async function openOffer(offer: SeatOffer | null) {
    if (holdPending.current || sending) return false
    if (offer?.id === activeOffer?.id && activeHold && ['HELD', 'WAITING', 'CONFIRMED'].includes(activeHold.status)) {
      return true
    }
    const operations = tickets.operations
    const existing = hold?.status === 'HELD' && operations ? hold : null
    const available = inventory?.sections.find(section => section.section_id === offer?.sectionId)?.available ?? 0
    const shouldReserve = Boolean(offer?.sectionId && operations && available > 0)
    holdPending.current = true
    setSending(true)
    setHoldError('')
    try {
      if (existing && operations) {
        try {
          await operations.cancelHold(existing.hold_id)
        } catch (error) {
          const state = await tickets.lookupHold(String(existing.hold_id))
          if (state.status === 'HELD') throw error
        }
      }
      receiveBookingHold(null)
      setActiveOffer(offer)
      setPreviewSection(null)
      setCustomerId('')
      setReviewing(false)
      if (shouldReserve && offer?.sectionId) {
        receiveBookingHold(await tickets.createHold(offer.sectionId, `web-${crypto.randomUUID()}`))
      }
      return true
    } catch (error) {
      setHoldError(errorMessage(error))
      return false
    } finally {
      if (shouldReserve || existing) await refreshInventory()
      holdPending.current = false
      setSending(false)
    }
  }

  function selectSection(id: string) {
    const offer = offers.find(seat => seat.sectionId === id)
    if (offer) void openOffer(activeOffer?.id === offer.id ? null : offer)
  }

  async function submitHold(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (holdPending.current || !canHold || !sectionId) return
    const customer = customerId.trim()
    if (!customer) {
      setHoldError('Nhập mã khách để đặt vé.')
      customerField.current?.focus()
      return
    }
    holdPending.current = true
    setSending(true)
    setHoldError('')
    try {
      receiveBookingHold(await (canWait && tickets.operations
        ? tickets.operations.joinWaitlist(sectionId, customer)
        : tickets.createHold(sectionId, customer)))
    } catch (error) {
      setHoldError(errorMessage(error))
    } finally {
      await refreshInventory()
      holdPending.current = false
      setSending(false)
    }
  }

  async function confirmBooking() {
    if (holdPending.current || activeHold?.status !== 'HELD' || !tickets.operations || holdDeadline === null) return
    const id = activeHold.hold_id
    holdPending.current = true
    setSending(true)
    setHoldError('')
    try {
      receiveBookingHold(await tickets.operations.confirmHold(id))
      setReviewing(false)
    } catch (error) {
      setHoldError(errorMessage(error))
      const readBack = await tickets.lookupHold(String(id)).catch(() => null)
      if (readBack) receiveBookingHold(readBack)
    } finally {
      await refreshInventory()
      holdPending.current = false
      setSending(false)
    }
  }

  function chooseBookingStep(step: number) {
    if (sending) return
    if (step === 0) {
      void openOffer(null).then(released => { if (released) navigate('schedule') })
    } else if (step === 1 && activeHold?.status === 'CONFIRMED') {
      void openOffer(null)
    } else if (step === 1 || step === 2 && activeHold?.status === 'HELD') {
      setReviewing(step === 2)
    }
  }

  async function submitLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lookupPending.current) return
    setLookupResult(null)
    setLookupError('')
    setPromoted(null)
    const id = lookupId.trim()
    if (!/^0*[1-9][0-9]*$/.test(id)) {
      setLookupError('Nhập mã giữ vé là số nguyên dương.')
      return
    }
    lookupPending.current = true
    setLookingUp(true)
    try {
      setLookupResult(await tickets.lookupHold(id))
    } catch (error) {
      setLookupError(errorMessage(error))
    } finally {
      lookupPending.current = false
      setLookingUp(false)
    }
  }

  function showHold(result: Hold) {
    setLookupId(String(result.hold_id))
    setLookupResult(result)
    setLookupError('')
    setPromoted(null)
    navigate('lookup')
  }

  function updateAfterReleases(releases: Release[]) {
    function updated(current: Hold | null) {
      if (!current) return null
      for (const release of releases) {
        if (release.hold.hold_id === current.hold_id) return release.hold
        if (release.promoted?.hold_id === current.hold_id) return release.promoted
      }
      return current
    }
    setHold(updated)
    setLookupResult(updated)
  }

  async function updateLookup(action: 'confirm' | 'cancel') {
    const operations = tickets.operations
    if (!operations || !lookupResult || lookupPending.current) return
    const id = lookupResult.hold_id
    lookupPending.current = true
    setUpdatingHold(true)
    setLookupError('')
    setPromoted(null)
    try {
      if (action === 'confirm') {
        const confirmed = await operations.confirmHold(id, enteredToken)
        setLookupResult(confirmed)
        setHold(current => current?.hold_id === id ? confirmed : current)
      } else {
        const release = await operations.cancelHold(id, enteredToken)
        updateAfterReleases([release])
        setPromoted(release.promoted)
      }
    } catch (error) {
      setLookupError(errorMessage(error))
    } finally {
      await refreshInventory()
      lookupPending.current = false
      setUpdatingHold(false)
    }
  }

  function navigate(next: Page, section?: string) {
    setPage(next)
    setDetailSection(section)
    setMenuOpen(false)
    if (next !== page) window.scrollTo(0, 0)
  }

  function chooseMatch(number: number) {
    if (number !== finalMatchNumber) return
    setChosenMatchNumber(number)
    navigate('booking')
  }

  return (
    <div className={collapsed ? 'app sidebar-collapsed' : 'app'}
      style={{
        '--backdrop-start-color': gradient.enabled ? gradient.startColor : 'var(--backdrop-base)',
        '--backdrop-end-color': gradient.enabled ? gradient.endColor : 'var(--backdrop-base)',
      } as CSSProperties}>
      <BackgroundGradientAnimation settings={backgroundSettings} dark={theme === 'dark'} />
      <aside ref={sidebar} className="desktop-nav">
        <div className="brand"><Ticket aria-hidden="true" /><span className="wordmark">Vé <em>World Cup</em></span></div>
        <SidebarNavigation active={page} collapsed={collapsed} onSelect={navigate} />
        <div className="sidebar-footer">
          <Button className="settings-link sidebar-dock-item" variant="ghost" aria-label="Cài đặt" aria-current={page === 'settings' ? 'page' : undefined}
            data-tooltip={collapsed ? 'Cài đặt' : undefined} onClick={() => navigate('settings')}>
            <span className="sidebar-icon"><Settings aria-hidden="true" /></span><span className="sidebar-label">Cài đặt</span>
          </Button>
          <Button className="account-link sidebar-dock-item" variant="ghost" aria-label="Tài khoản demo Khoa"
            data-tooltip={collapsed ? 'Tài khoản demo Khoa' : undefined} onClick={() => navigate('settings')}>
            <span className="sidebar-icon"><AccountAvatar /></span>
            <span className="account-label sidebar-label"><strong>Khoa</strong><small>Tài khoản demo</small></span>
          </Button>
        </div>
        <Button className="collapse-toggle" size="icon" variant="ghost" aria-expanded={!collapsed}
          aria-label={collapsed ? 'Mở rộng điều hướng' : 'Thu gọn điều hướng'} onClick={() => setCollapsed(!collapsed)}>
          <ChevronLeft aria-hidden="true" />
        </Button>
      </aside>
      <main>
        <header className="toolbar">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button className="mobile-menu" variant="ghost" size="icon" aria-label="Mở điều hướng"><Menu /></Button>
            </SheetTrigger>
            <SheetContent side="left" className="mobile-sheet" onCloseAutoFocus={event => {
              if (page === 'settings') {
                event.preventDefault()
                pageHeading.current?.focus({ preventScroll: true })
              }
            }}>
              <SheetTitle>Vé World Cup</SheetTitle>
              <SidebarNavigation active={page} onSelect={navigate} />
              <Button variant="ghost" className="mobile-settings-link" aria-current={page === 'settings' ? 'page' : undefined}
                onClick={() => navigate('settings')}><Settings aria-hidden="true" /> Cài đặt</Button>
            </SheetContent>
          </Sheet>
          <p className="toolbar-title">Welcome back, <strong>Khoa</strong></p>
          <ToolbarActions dark={theme === 'dark'} hold={hold} onSettings={() => {
            navigate('settings')
            if (page === 'settings') pageHeading.current?.focus({ preventScroll: true })
          }}
            onToggleTheme={() => setTheme(current => current === 'light' ? 'dark' : 'light')}
            onHelp={() => navigate('help')} onLookup={id => {
              if (id != null) setLookupId(String(id))
              navigate('lookup')
            }}
            onSearch={query => {
              if (/^\d+$/.test(query)) {
                setLookupId(query)
                setLookupResult(null)
                setLookupError('')
                navigate('lookup')
              } else {
                setScheduleQuery(query)
                navigate('schedule')
              }
            }} />
        </header>
        {(page !== 'schedule' || !statistics) && <header className="page-heading">
          <h1 ref={pageHeading} tabIndex={-1}>{page === 'settings' ? 'Hồ sơ & Cài đặt' : pages.find(item => item.id === page)?.label}</h1>
          {mock && <Badge variant="outline">Dữ liệu mẫu</Badge>}
          {!mock && page === 'booking' && chosenMatch && <Badge variant="outline">Mô phỏng</Badge>}
          {page === 'booking' && chosenMatch && (
            <Button variant="ghost" className="change-match" onClick={() => chooseBookingStep(0)}>
              <CalendarDays aria-hidden="true" /> Lịch thi đấu
            </Button>
          )}
          {(page === 'standings' || page === 'tournament-statistics') && (
            <Button variant="ghost" className="change-match" onClick={() => navigate('schedule')}>
              <ArrowLeft aria-hidden="true" /> Lịch thi đấu
            </Button>
          )}
        </header>}
        {page === 'booking' && !chosenMatch && (
          <>
          <BookingSteps current={0} reachable={0} onStep={() => navigate('schedule')} />
          <Card className="single-card">
            <CardHeader><CardTitle><h2>Chọn trận đấu trước</h2></CardTitle></CardHeader>
            <CardContent className="match-gate">
              <p>Bản demo chỉ hỗ trợ giữ vé cho trận chung kết. Chọn trận đó trong lịch thi đấu để mở sơ đồ ghế.</p>
              <Button onClick={() => navigate('schedule')}>Mở lịch thi đấu</Button>
            </CardContent>
          </Card>
          </>
        )}
        {page === 'booking' && chosenMatch && (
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
        )}
        {page === 'schedule' && (
          <>
            {statistics && <TournamentSchedule fixtures={fixtures} statistics={statistics} mock={mock}
              query={scheduleQuery} onQueryChange={setScheduleQuery} onSelectMatch={chooseMatch} onOpenDetails={navigate} />}
            {!statistics && !catalogError && <p role="status">Đang tải lịch thi đấu…</p>}
            {catalogError && <div className="retry">
              <ErrorNotice message={catalogError} />
              <Button variant="outline" onClick={() => setCatalogAttempt(attempt => attempt + 1)}>Tải lại lịch</Button>
            </div>}
          </>
        )}
        {(page === 'standings' || page === 'tournament-statistics') && (
          statistics ? <TournamentDetails key={page} page={page} statistics={statistics}
            initialMetric={detailSection} onOpenDetails={navigate} /> :
            catalogError ? <div className="retry">
              <ErrorNotice message={catalogError} />
              <Button variant="outline" onClick={() => setCatalogAttempt(attempt => attempt + 1)}>Thử lại</Button>
            </div> : <p role="status">Đang tải dữ liệu giải đấu…</p>
        )}
        {page === 'team-statistics' && <FifaStatistics key={`team-${detailSection ?? ''}`} kind="team" initialGroup={detailSection} />}
        {page === 'player-statistics' && <FifaStatistics key={`player-${detailSection ?? ''}`} kind="player" initialGroup={detailSection} />}
        {page === 'lookup' && (
          <div className="ticket-lookup-layout">
            <Card className="single-card ticket-lookup-card">
              <CardContent>
                <form onSubmit={submitLookup}>
                  <Field>
                    <FieldLabel htmlFor="hold-id">Mã giữ vé</FieldLabel>
                    <Input id="hold-id" inputMode="numeric" autoComplete="off" required value={lookupId} disabled={lookingUp || updatingHold}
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
                    <Button type="button" variant="outline" disabled={updatingHold || needsToken && !enteredToken}
                      onClick={() => updateLookup('cancel')}>{lookupResult.status === 'WAITING' ? 'Hủy lượt chờ' : 'Hủy lượt giữ'}</Button>
                  </div>
                )}
                {updatingHold && <p role="status">Đang cập nhật lượt…</p>}
                {lookupError && <ErrorNotice message={lookupError} />}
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
                <CardContent><TicketLocationMap geometry={geometry} offer={lookupOffer} assigned={lookupSeated}
                  pitchPhoto={pitchPhoto} /></CardContent>
              </Card>
            )}
          </div>
        )}
        {page === 'help' && (
          <Card className="single-card">
            <CardHeader><CardTitle><h2>Cách giữ vé</h2></CardTitle></CardHeader>
            <CardContent className="help">
              <ol>
                <li>Chọn vị trí còn vé trên sơ đồ hoặc chọn một dòng vé demo trong danh sách.</li>
                <li>Vé còn chỗ được giữ ngay khi chọn. Nếu khu đã đầy, nhập mã khách để đăng ký chờ.</li>
                <li>Lưu mã giữ vé để tra trạng thái. Xác nhận trước khi đồng hồ đếm ngược kết thúc.</li>
              </ol>
              {tickets.operations && (
                <>
                  <p>Chọn vé còn trống để giữ chỗ. Với vị trí hết vé, bạn có thể đăng ký chờ. Vào Tra mã vé để xác nhận hoặc hủy lượt.</p>
                </>
              )}
            </CardContent>
          </Card>
        )}
        {page === 'settings' && <SettingsPage theme={theme} onThemeChange={setTheme}
          background={backgroundSettings} onBackgroundChange={setBackgroundSettings} />}
      </main>
      {!mock && <TicketChat offers={offers} onHelp={() => navigate('help')}
        onSchedule={() => navigate('schedule')}
        onMap={section => {
          chooseMatch(finalMatchNumber)
          setPreviewSection(section ?? null)
          requestAnimationFrame(() => document.querySelector('.map-panel')?.scrollIntoView({ block: 'start' }))
        }}
        transactionId={hold?.customer_id.startsWith('web-') ? hold.customer_id.slice(4) : undefined} />}
    </div>
  )
}
