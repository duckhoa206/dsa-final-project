// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Khung ứng dụng và điều hướng giữa các trang

import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { ArrowLeft, CalendarDays, ChevronLeft, Menu, Settings, Ticket } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { BackgroundGradientAnimation } from '@/components/ui/background-gradient-animation'
import { readBackgroundSettings, saveBackgroundSettings } from '@/lib/background-settings'
import mockGeometry from '@/assets/stadium-sections.json'
import { loadCatalog } from './api/catalog'
import { liveTickets } from './api/tickets'
import type { TicketsClient } from './api/tickets'
import { AccountAvatar } from './components/AccountAvatar'
import { ErrorNotice } from './components/ErrorNotice'
import { HoldCountdown } from './components/HoldCountdown'
import { FifaStatistics } from './components/FifaStatistics'
import { SettingsPage } from './components/SettingsPage'
import { pages, SidebarNavigation, useSidebarDock } from './components/SidebarNavigation'
import type { Page } from './components/SidebarNavigation'
import { TicketChat } from './components/TicketChat'
import { ToolbarActions } from './components/ToolbarActions'
import { TournamentDetails } from './components/TournamentDetails'
import { TournamentSchedule } from './components/TournamentSchedule'
import { sectionLabel, seatOffers } from './data/demo-seats'
import { finalMatchNumber, finalStandings, knockoutMatches, tournamentLeaderboards, tournamentTotals } from './data/world-cup'
import { useBooking } from './hooks/useBooking'
import { useInventory, useInventoryPolling } from './hooks/useInventory'
import { useLookup } from './hooks/useLookup'
import { useMyTickets } from './hooks/useMyTickets'
import { useRoute } from './hooks/useRoute'
import { BookingPage } from './pages/BookingPage'
import { HelpPage } from './pages/HelpPage'
import { LookupPage } from './pages/LookupPage'
import { OverviewPage } from './pages/OverviewPage'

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

export default function App({ tickets = liveTickets, mock = false }: AppProps) {
  const [theme, setTheme] = useState<Theme>(readTheme)
  const [backgroundSettings, setBackgroundSettings] = useState(readBackgroundSettings)
  const gradient = backgroundSettings.gradient
  const [route, go] = useRoute()
  const page = route.page
  const detailSection = route.section
  const pageHeading = useRef<HTMLHeadingElement>(null)
  const [scheduleQuery, setScheduleQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const sidebar = useRef<HTMLElement>(null)
  const [collapsed, setCollapsed] = useState(() => window.innerWidth < 1280)
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadCatalog>> | null>(null)
  const [catalogError, setCatalogError] = useState('')
  const [catalogAttempt, setCatalogAttempt] = useState(0)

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

  const fixtures = mock ? knockoutMatches : catalog?.matches ?? []
  const statistics = mock
    ? { standings: finalStandings, totals: tournamentTotals, leaderboards: tournamentLeaderboards }
    : catalog?.statistics
  const offers = mock ? seatOffers : catalog?.stadium.offers ?? []
  const geometry = mock ? mockGeometry : catalog?.stadium.geometry
  const pitchPhoto = catalog?.stadium.pitch_photo
  // Bản demo chỉ bán vé trận chung kết nên trang Đặt vé mở thẳng trận này.
  const chosenMatch = fixtures.find(match => match.number === finalMatchNumber)

  function navigate(next: Page, section?: string) {
    go({ page: next, section })
    setMenuOpen(false)
    if (next !== page) window.scrollTo(0, 0)
  }

  const inventoryState = useInventory(tickets)
  const { inventory, loading, error: inventoryError, refresh: refreshInventory } = inventoryState
  const booking = useBooking({ tickets, offers, inventory, loading, inventoryError, refreshInventory,
    leave: () => navigate('schedule') })
  useInventoryPolling(tickets, inventoryState, page === 'booking' && !mock && !booking.sending)
  const lookup = useLookup({ tickets, active: page === 'lookup', code: route.code, refreshInventory,
    onReleases: booking.setHold,
    showCode: (code, replace) => go({ page: 'lookup', code }, replace) })

  // Mở sơ đồ và làm nổi một phân khu, không giữ ghế.
  function showSection(section?: string) {
    navigate('booking')
    booking.setPreviewSection(section ?? null)
    requestAnimationFrame(() => document.querySelector('.map-panel')?.scrollIntoView({ block: 'start' }))
  }

  const myTickets = useMyTickets(tickets)
  const promoted = myTickets.filter(item => item.promoted && item.hold.status === 'HELD')
  const waiting = myTickets.filter(item => item.hold.status === 'WAITING' && item.hold.hold_id !== booking.activeHold?.hold_id)
  const notices = [
    ...promoted.map(item => ({ holdId: item.hold.hold_id, text: `Mã ${item.hold.hold_id} đã được cấp vé` })),
    ...(booking.hold && !promoted.some(item => item.hold.hold_id === booking.hold!.hold_id)
      ? [{ holdId: booking.hold.hold_id, text: `Lượt giữ vé #${booking.hold.hold_id}` }] : []),
  ]
  const openTicket = (holdId: number) => go({ page: 'lookup', code: String(holdId) })

  function chooseMatch(number: number) {
    if (number === finalMatchNumber) navigate('booking')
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
          <p className="toolbar-title">
            <span className="toolbar-greeting">Chào <strong>Khoa</strong></span>
            <span className="toolbar-page" aria-hidden="true">{page === 'settings' ? 'Cài đặt' : pages.find(item => item.id === page)?.label}</span>
          </p>
          <ToolbarActions dark={theme === 'dark'} notices={notices} onSettings={() => {
            navigate('settings')
            if (page === 'settings') pageHeading.current?.focus({ preventScroll: true })
          }}
            onToggleTheme={() => setTheme(current => current === 'light' ? 'dark' : 'light')}
            onHelp={() => navigate('help')} onLookup={id => go({ page: 'lookup', code: id == null ? undefined : String(id) })}
            onSearch={query => {
              if (/^\d+$/.test(query)) {
                go({ page: 'lookup', code: query })
              } else {
                setScheduleQuery(query)
                navigate('schedule')
              }
            }} />
        </header>
        {promoted.map(({ hold, receivedAt }) => (
          <div key={hold.hold_id} className="promotion-notice" role="status">
            <p>Lượt chờ mã {hold.hold_id} · {sectionLabel(offers, hold.section_id)} đã được cấp vé. Xác nhận trước khi hết giờ.</p>
            {hold.remaining_ms != null && <HoldCountdown deadline={receivedAt + hold.remaining_ms} />}
            <Button variant="outline" onClick={() => openTicket(hold.hold_id)}>Xem vé</Button>
          </div>
        ))}
        {(page !== 'schedule' || !statistics) && <header className="page-heading">
          <h1 ref={pageHeading} tabIndex={-1}>{page === 'settings' ? 'Hồ sơ & Cài đặt' : pages.find(item => item.id === page)?.label}</h1>
          {mock && <Badge variant="outline">Dữ liệu mẫu</Badge>}
          {!mock && page === 'booking' && chosenMatch && <Badge variant="outline">Mô phỏng</Badge>}
          {page === 'booking' && chosenMatch && (
            <Button variant="ghost" className="change-match" onClick={() => booking.chooseBookingStep(0)}>
              <CalendarDays aria-hidden="true" /> Lịch thi đấu
            </Button>
          )}
          {(page === 'standings' || page === 'tournament-statistics') && (
            <Button variant="ghost" className="change-match" onClick={() => navigate('schedule')}>
              <ArrowLeft aria-hidden="true" /> Lịch thi đấu
            </Button>
          )}
        </header>}
        {page === 'overview' && <OverviewPage tickets={tickets} match={chosenMatch} offers={offers}
          myTickets={myTickets} onBook={() => navigate('booking')} onShowSection={showSection}
          onLookup={openTicket} />}
        {page === 'booking' && !chosenMatch && (catalogError ? <div className="retry">
          <ErrorNotice message={catalogError} />
          <Button variant="outline" onClick={() => setCatalogAttempt(attempt => attempt + 1)}>Thử lại</Button>
        </div> : <p role="status">Đang tải trận đấu…</p>)}
        {page === 'booking' && chosenMatch && <BookingPage tickets={tickets} mock={mock} booking={booking}
          chosenMatch={chosenMatch} offers={offers} geometry={geometry} pitchPhoto={pitchPhoto}
          inventory={inventory} inventoryError={inventoryError} loading={loading} refreshInventory={refreshInventory}
          navigate={navigate} showHold={lookup.showHold} waiting={waiting} openTicket={openTicket} />}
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
        {page === 'lookup' && <LookupPage tickets={tickets} mock={mock} lookup={lookup} offers={offers}
          geometry={geometry} pitchPhoto={pitchPhoto} inventory={inventory}
          myTickets={myTickets} openTicket={openTicket} />}
        {page === 'help' && <HelpPage tickets={tickets} />}
        {page === 'settings' && <SettingsPage theme={theme} onThemeChange={setTheme}
          background={backgroundSettings} onBackgroundChange={setBackgroundSettings} />}
      </main>
      {!mock && <TicketChat offers={offers} onHelp={() => navigate('help')}
        onSchedule={() => navigate('schedule')}
        onMap={showSection}
        transactionId={booking.hold?.customer_id.startsWith('web-') ? booking.hold.customer_id.slice(4) : undefined} />}
    </div>
  )
}
