// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 17/12/2026
// Nội dung: Danh mục World Cup 2026 cho đồ án DSA

import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CalendarDays, ChartNoAxesColumnIncreasing, ChevronDown, ExternalLink, Globe2, MapPin, Search, Shield, Trophy, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { fifaResultsUrl, fifaTournamentNumbersUrl, finalMatchNumber, stages } from '@/data/world-cup'
import type { Match, Stage, TournamentStats } from '@/data/world-cup'
import { loadFifaStatistics } from '@/api/fifa-statistics'
import type { StatisticGroup, StatisticsKind } from '@/api/fifa-statistics'
import './TournamentSchedule.css'
import { loadTeamFlags } from '@/api/catalog'
import argentina from '@/assets/teams/ar.svg'
import belgium from '@/assets/teams/be.svg'
import brazil from '@/assets/teams/br.svg'
import colombia from '@/assets/teams/co.svg'
import curacao from '@/assets/teams/cw.svg'
import england from '@/assets/teams/gb-eng.svg'
import france from '@/assets/teams/fr.svg'
import morocco from '@/assets/teams/ma.svg'
import mexico from '@/assets/teams/mx.svg'
import norway from '@/assets/teams/no.svg'
import portugal from '@/assets/teams/pt.svg'
import paraguay from '@/assets/teams/py.svg'
import spain from '@/assets/teams/es.svg'
import switzerland from '@/assets/teams/ch.svg'

const formatStat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const teamFlags: Record<string, string> = {
  Argentina: argentina,
  Anh: england,
  'Ma Rốc': morocco,
  'Na Uy': norway,
  Pháp: france,
  'Tây Ban Nha': spain,
  Bỉ: belgium,
  'Bồ Đào Nha': portugal,
  Brazil: brazil,
  Colombia: colombia,
  Curaçao: curacao,
  Mexico: mexico,
  Paraguay: paraguay,
  'Thụy Sĩ': switzerland,
}

type TeamFlags = Readonly<Record<string, string>>

export function useTeamFlags() {
  const [flags, setFlags] = useState<TeamFlags>({})
  useEffect(() => {
    const request = new AbortController()
    loadTeamFlags(request.signal).then(
      sources => { if (!request.signal.aborted) setFlags(sources) },
      () => { /* Keep the bundled flags available when the catalog is offline. */ },
    )
    return () => request.abort()
  }, [])
  return flags
}

function MoreButton({ label, onClick }: { label: string; onClick: () => void }) {
  return <Button type="button" size="sm" variant="ghost" className="schedule-more" aria-label={`Xem thêm: ${label}`}
    onClick={onClick}>Xem thêm <ArrowRight aria-hidden="true" /></Button>
}

function TeamFlag({ team, flags, compact = false }: { team: string; flags: TeamFlags; compact?: boolean }) {
  const fallback = teamFlags[team]
  const source = flags[team] ?? fallback
  if (!source) return null

  return <img src={source} alt="" width={compact ? 26 : 30} height={compact ? 18 : 22}
    onError={({ currentTarget }) => {
      if (fallback && currentTarget.getAttribute('src') !== fallback) currentTarget.src = fallback
      else currentTarget.style.visibility = 'hidden'
    }} />
}

function displayDate(date: string) {
  return `${date.slice(8)}/${date.slice(5, 7)}`
}

function searchText(value: string) {
  return value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd')
}

export function SchedulePreview({ matches, onOpenSchedule }: { matches: readonly Match[]; onOpenSchedule: () => void }) {
  const previewMatches = matches.filter(match => match.number >= 101)
  return (
    <Card className="dashboard-panel schedule-panel" aria-labelledby="schedule-heading">
      <CardHeader className="panel-header">
        <CardTitle><h2 id="schedule-heading">Từ bán kết đến chung kết</h2></CardTitle>
        <Button variant="ghost" className="dashboard-link" onClick={onOpenSchedule}>Xem lịch thi đấu <ArrowRight /></Button>
      </CardHeader>
      <CardContent className="schedule-content">
        <ul className="match-list" aria-label="Các trận World Cup 2026">
          {previewMatches.map(match => (
            <li key={match.number} className="match-row">
              <div className="match-day">
                <time dateTime={match.date}>{match.date.slice(8)}/{match.date.slice(5, 7)}</time>
                <span>{match.stage}</span>
              </div>
              <div className="match-teams">
                <strong>{match.home} – {match.away}</strong>
                <span>{match.stadium}</span>
              </div>
              <span className="match-score" aria-label={`Tỷ số ${match.score}`}>{match.score}</span>
              {match.number === finalMatchNumber && (
                <Badge variant="outline" className="match-demo">Có demo giữ vé</Badge>
              )}
            </li>
          ))}
        </ul>
        <p className="schedule-source">
          <span>Ngày thi đấu theo giờ địa phương.</span>
          <a href={fifaResultsUrl} target="_blank" rel="noreferrer">Nguồn FIFA <ExternalLink aria-hidden="true" /></a>
        </p>
      </CardContent>
    </Card>
  )
}


function FixtureCard({ match, flags, onSelect }: { match: Match; flags: TeamFlags; onSelect: (number: number) => void }) {
  const canBook = match.number === finalMatchNumber
  const [score, extraTime] = match.score.split(' (')
  return (
    <Card className="fixture-card" data-bookable={canBook}>
      <header className="fixture-header">
        <div className="fixture-meta">
          <Badge variant="outline">{match.group_name ? `Bảng ${match.group_name}` : match.stage}</Badge>
          <time dateTime={match.date}><CalendarDays aria-hidden="true" />{displayDate(match.date)}</time>
        </div>
        <span className="fixture-status">{canBook ? 'Giữ vé mô phỏng' : 'Đã kết thúc'}</span>
      </header>
      <div className="fixture-scoreboard">
        <div className="fixture-team fixture-home">
          <span>{match.home}</span>
          <TeamFlag team={match.home} flags={flags} />
        </div>
        <div className="fixture-result">
          <strong aria-label={`Tỷ số ${match.score}`}>{score}</strong>
          {match.home_penalties != null
            ? <small>Luân lưu <span className="fixture-penalties">{match.home_penalties}–{match.away_penalties}</span></small>
            : (extraTime || match.extra_time) && <small>Hiệp phụ</small>}
        </div>
        <div className="fixture-team fixture-away">
          <TeamFlag team={match.away} flags={flags} />
          <span>{match.away}</span>
        </div>
      </div>
      <footer className="fixture-footer">
        <span><MapPin aria-hidden="true" />{match.stadium}</span>
        {canBook && (
          <Button className="fixture-book" type="button" onClick={() => onSelect(match.number)}>
            Chọn trận để đặt vé <ArrowRight aria-hidden="true" />
          </Button>
        )}
      </footer>
    </Card>
  )
}

export function TournamentStatistics({ leaderboards, flags = {}, initialMetric, onMore, onMetricChange }: {
  leaderboards: TournamentStats['leaderboards']
  flags?: TeamFlags
  onMetricChange?: (metricId: string) => void
  initialMetric?: string
  onMore?: (metricId: string) => void
}) {
  const [metricId, setMetricId] = useState(initialMetric ?? leaderboards[0]?.id)
  const leaderboard = leaderboards.find(metric => metric.id === metricId) ?? leaderboards[0]
  if (!leaderboard) return <p>Chưa có thống kê giải đấu.</p>

  return (
    <Card className="tournament-panel">
      <CardHeader className="tournament-panel-header">
        <ChartNoAxesColumnIncreasing aria-hidden="true" />
        <h2 id="tournament-statistics-title">Thống kê World Cup 2026</h2>
        {onMore && <MoreButton label="Thống kê World Cup 2026" onClick={() => onMore(leaderboard.id)} />}
      </CardHeader>
      <div className="tournament-metrics" role="group" aria-label="Chọn chỉ số thống kê">
        {leaderboards.map(metric => (
          <Button key={metric.id} type="button" variant="outline" aria-pressed={metric.id === leaderboard.id}
            aria-controls="tournament-leaderboard" onClick={() => { setMetricId(metric.id); onMetricChange?.(metric.id) }}>
            {metric.label}
          </Button>
        ))}
      </div>
      {leaderboard.description && <p className="tournament-metric-description">{leaderboard.description}</p>}
      <table id="tournament-leaderboard" className="tournament-standings" aria-label={`Bảng xếp hạng ${leaderboard.label.toLowerCase()}`}>
        <thead>
          <tr>
            <th scope="col">Hạng</th>
            <th scope="col">{leaderboard.entries[0]?.player ? 'Cầu thủ' : 'Đội tuyển'}</th>
            <th scope="col">{leaderboard.id === 'xg' ? 'xG' : leaderboard.label}</th>
          </tr>
        </thead>
        <tbody>
          {(onMore ? leaderboard.entries.slice(0, 4) : leaderboard.entries).map(({ player, team, value }) => {
            const rank = leaderboard.entries.findIndex(entry => entry.value === value) + 1
            return (
              <tr key={player ?? team}>
                <td><span className="tournament-rank" data-winner={rank === 1}>{rank}</span></td>
                <th scope="row">
                  <span className="tournament-team">
                    <TeamFlag team={team} flags={flags} compact />
                    <span>{player ?? team}{player && <small>{team}</small>}</span>
                  </span>
                </th>
                <td><strong className="tournament-stat-value">{formatStat.format(value)}</strong></td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <a className="tournament-source" href={leaderboard.source} target="_blank" rel="noreferrer">
        Số liệu từ FIFA <ExternalLink aria-hidden="true" />
      </a>
    </Card>
  )
}

export function TournamentStandingsTable({ standings, flags = {}, source = fifaResultsUrl, onMore }: {
  standings: TournamentStats['standings']
  flags?: TeamFlags
  source?: string
  onMore?: () => void
}) {
  return (
    <Card className="tournament-panel">
      <CardHeader className="tournament-panel-header">
        <Trophy aria-hidden="true" />
        <div>
          <h2 id="tournament-standings-title">Bảng xếp hạng chung cuộc</h2>
          <p>FIFA World Cup 2026</p>
        </div>
        {onMore && <MoreButton label="Bảng xếp hạng chung cuộc" onClick={onMore} />}
      </CardHeader>
      <table className="tournament-standings" aria-labelledby="tournament-standings-title">
        <thead>
          <tr><th scope="col">Hạng</th><th scope="col">Đội tuyển</th><th scope="col">Thành tích</th></tr>
        </thead>
        <tbody>
          {(onMore ? standings.slice(0, 4) : standings).map(({ team, position, rank }, index) => (
            <tr key={team}>
              <td><span className="tournament-rank" data-winner={(rank ?? index + 1) === 1}>{rank ?? index + 1}</span></td>
              <th scope="row">
                <span className="tournament-team"><TeamFlag team={team} flags={flags} compact />{team}</span>
              </th>
              <td>{position}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <a className="tournament-source" href={source} target="_blank" rel="noreferrer">
        Kết quả chính thức từ FIFA <ExternalLink aria-hidden="true" />
      </a>
    </Card>
  )
}

const scaleDetails: Record<string, string> = {
  'Đội tuyển': 'đội',
  'Trận đấu': 'trận',
  'Thành phố': '3 nước',
  'Bàn thắng': 'bàn',
  'Bàn/trận': 'bàn/trận',
}

export function TournamentScale({ totals, source = fifaTournamentNumbersUrl }: { totals: TournamentStats['totals']; source?: string }) {
  return (
    <div className="schedule-scale">
      <div className="schedule-scale-label">
        <Globe2 size={15} aria-hidden="true" />
        <span>Canada, Mexico và Mỹ</span>
        <a href={source} target="_blank" rel="noreferrer" aria-label="Quy mô giải đấu theo FIFA">FIFA <ExternalLink size={12} aria-hidden="true" /></a>
      </div>
      <dl className="tournament-totals">
        {totals.map(({ value, label }) => (
          <div key={label}>
            <dt>{label === 'Bàn/trận' ? 'Trung bình' : label}</dt>
            <dd>
              {formatStat.format(value)}
              {scaleDetails[label] && <small>{scaleDetails[label]}</small>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function FifaPreview({ kind, onMore }: { kind: StatisticsKind; onMore: () => void }) {
  const [group, setGroup] = useState<StatisticGroup | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const player = kind === 'player'
  const title = player ? 'Thống kê cầu thủ' : 'Thống kê đội tuyển'
  const Icon = player ? Users : Shield

  useEffect(() => {
    const request = new AbortController()
    loadFifaStatistics(kind, request.signal, true).then(
      dataset => {
        if (request.signal.aborted) return
        const preview = dataset.groups[0]
        if (preview) setGroup(preview)
        else setError('Chưa có số liệu.')
      },
      () => { if (!request.signal.aborted) setError('Chưa tải được số liệu.') },
    )
    return () => request.abort()
  }, [kind, attempt])

  return (
    <Card className="tournament-panel">
      <CardHeader className="tournament-panel-header">
        <Icon aria-hidden="true" />
        <div><h2>{title}</h2><p>{player ? 'Vua phá lưới' : 'Tấn công'}</p></div>
        <MoreButton label={title} onClick={onMore} />
      </CardHeader>
      {error ? <div className="schedule-preview-status" role="status">{error}
        <Button type="button" size="sm" variant="outline" onClick={() => { setError(''); setAttempt(value => value + 1) }}>Thử lại</Button>
      </div> : !group ? <p className="schedule-preview-status" role="status">Đang tải số liệu…</p> :
        <table className="tournament-standings schedule-preview-table" aria-label={title}>
          <thead><tr><th scope="col">{player ? 'Cầu thủ' : 'Đội tuyển'}</th><th scope="col">Bàn thắng</th><th scope="col">Kiến tạo</th></tr></thead>
          <tbody>
            {group.rows.slice(0, 4).map(row => (
              <tr key={row.id}>
                <th scope="row"><span className="schedule-preview-identity">
                  {(player ? row.photoUrl : row.flagUrl) && <img className={player ? 'schedule-portrait' : 'schedule-flag'}
                    src={player ? row.photoUrl : row.flagUrl} alt="" loading="lazy" />}
                  <span>{player ? row.name : row.teamLabel ?? row.name}{player && <small>{row.teamLabel ?? row.teamName}</small>}</span>
                </span></th>
                <td>{row.values.Goals ?? '—'}</td><td>{row.values.Assists ?? '—'}</td>
              </tr>
            ))}
            {!group.rows.length && <tr><td colSpan={3}>Chưa có số liệu.</td></tr>}
          </tbody>
        </table>}
    </Card>
  )
}

type DetailsPage = 'standings' | 'tournament-statistics' | 'team-statistics' | 'player-statistics'

export function TournamentSchedule({ fixtures, statistics, query, onQueryChange, onSelectMatch, onOpenDetails, mock = false }: {
  mock?: boolean
  onOpenDetails: (page: DetailsPage, section?: string) => void
  fixtures: readonly Match[]
  statistics: TournamentStats
  query: string
  onQueryChange: (query: string) => void
  onSelectMatch: (number: number) => void
}) {
  const [onlyBookable, setOnlyBookable] = useState(false)
  const [stage, setStage] = useState<Stage | ''>('')
  const [newestFirst, setNewestFirst] = useState(false)
  const flags = useTeamFlags()
  const searchResult = useRef<HTMLParagraphElement>(null)
  const fixtureWindow = useRef<HTMLDivElement>(null)
  const [pagination, setPagination] = useState({ filter: '', page: 1 })
  const filter = JSON.stringify([query, onlyBookable, stage, newestFirst])
  if (pagination.filter !== filter) setPagination({ filter, page: 1 })
  const page = pagination.filter === filter ? pagination.page : 1
  const terms = searchText(query.trim()).split(/\s+/).filter(Boolean)
  const matches = fixtures.filter(match =>
    (!onlyBookable || match.number === finalMatchNumber) && (!stage || match.stage === stage)
    && terms.every(term => searchText(`${match.home} ${match.away} ${match.stadium}`).includes(term)),
  )
  matches.sort((first, second) => {
    const byDate = first.date.localeCompare(second.date)
    return (newestFirst ? -byDate : byDate) || first.number - second.number
  })

  const pageSize = 12
  const pageCount = Math.ceil(matches.length / pageSize)
  const visibleMatches = matches.slice((page - 1) * pageSize, page * pageSize)

  useEffect(() => {
    if (fixtureWindow.current) fixtureWindow.current.scrollTop = 0
  }, [page, filter])

  function changePage(next: number) {
    setPagination({ filter, page: next })
    searchResult.current?.focus()
  }

  return (
    <section className="schedule-page" aria-label="Lịch và kết quả World Cup 2026">
      <header className="schedule-overview">
        <div>
          <div className="page-heading"><h1>Lịch thi đấu</h1>{mock && <Badge variant="outline">Dữ liệu mẫu</Badge>}</div>
          <p className="tournament-note">Lịch và kết quả World Cup 2026. Trận chung kết có vé mô phỏng.</p>
        </div>
        <TournamentScale totals={statistics.totals} source={statistics.totalsSource} />
      </header>
      <div className="schedule-toolbar">
        <div className="schedule-scope" role="group" aria-label="Lọc trận có đặt vé">
          <Button type="button" variant="ghost" aria-pressed={!onlyBookable} onClick={() => setOnlyBookable(false)}>Tất cả</Button>
          <Button type="button" variant="ghost" aria-pressed={onlyBookable} onClick={() => {
            setOnlyBookable(true)
            setStage('')
            onQueryChange('')
          }}>Có đặt vé</Button>
        </div>
        <div className="schedule-select">
          <select aria-label="Vòng đấu" value={stage} onChange={event => setStage(event.target.value as Stage | '')}>
            <option value="">Mọi vòng đấu</option>
            {stages.map(round => <option key={round} value={round}>{round}</option>)}
          </select>
          <ChevronDown aria-hidden="true" />
        </div>
        <div className="schedule-select">
          <select aria-label="Sắp xếp theo ngày" value={newestFirst ? 'newest' : 'oldest'}
            onChange={event => setNewestFirst(event.target.value === 'newest')}>
            <option value="oldest">Cũ nhất trước</option>
            <option value="newest">Mới nhất trước</option>
          </select>
          <ChevronDown aria-hidden="true" />
        </div>
        <form className="schedule-search" role="search" aria-label="Tìm trận trong lịch thi đấu" onSubmit={event => {
          event.preventDefault()
          onQueryChange(query.trim())
          searchResult.current?.focus()
        }}>
          <div className="schedule-search-field">
            <Search aria-hidden="true" />
            <Input type="search" aria-label="Tìm đội tuyển hoặc sân" placeholder="Tìm đội tuyển hoặc sân…" value={query}
              onChange={event => onQueryChange(event.target.value)} />
          </div>
          <Button type="submit" className="schedule-search-submit">Tìm kiếm</Button>
        </form>
      </div>
      <div className="schedule-summary">
        <p ref={searchResult} role="status" tabIndex={-1}>{matches.length} trận</p>
        <p>Ngày theo giờ địa phương · <a href={fifaResultsUrl} target="_blank" rel="noreferrer">Nguồn FIFA <ExternalLink aria-hidden="true" /></a></p>
      </div>
      <div className="schedule-columns">
        {matches.length > 0 ? (
          <div className="schedule-fixtures">
            <div ref={fixtureWindow} className="schedule-fixture-window" role="region" aria-label="Danh sách trận đấu" tabIndex={0}>
              <ul className="fixture-list" aria-label="Các trận World Cup 2026">
                {visibleMatches.map(match => <li key={match.number}><FixtureCard match={match} flags={flags} onSelect={onSelectMatch} /></li>)}
              </ul>
            </div>
            {pageCount > 1 && (
              <nav className="schedule-pagination" aria-label="Phân trang lịch thi đấu">
                <Button variant="outline" disabled={page === 1} onClick={() => changePage(page - 1)}>Trang trước</Button>
                <span aria-live="polite">Trang {page}/{pageCount}</span>
                <Button variant="outline" disabled={page === pageCount} onClick={() => changePage(page + 1)}>Trang sau</Button>
              </nav>
            )}
          </div>
        ) : (
          <Card className="fixture-empty">
            <CardContent>
              <p>Không tìm thấy trận phù hợp.</p>
              <Button type="button" variant="outline" onClick={() => {
                setOnlyBookable(false)
                setStage('')
                onQueryChange('')
              }}>Xóa bộ lọc</Button>
            </CardContent>
          </Card>
        )}
        <aside className="schedule-cards" aria-label="Thông tin World Cup 2026">
          <TournamentStandingsTable standings={statistics.standings} flags={flags} source={statistics.standingsSource} onMore={() => onOpenDetails('standings')} />
          <TournamentStatistics leaderboards={statistics.leaderboards} flags={flags} onMore={metric => onOpenDetails('tournament-statistics', metric)} />
          <FifaPreview kind="team" onMore={() => onOpenDetails('team-statistics', 'gct_attack')} />
          <FifaPreview kind="player" onMore={() => onOpenDetails('player-statistics', 'gcp_top_scorer')} />
        </aside>
      </div>
    </section>
  )
}
