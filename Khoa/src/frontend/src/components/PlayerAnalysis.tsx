// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: So sánh chỉ số cầu thủ với trung bình theo vị trí và toàn giải

import { Component, useEffect, useRef, useState } from 'react'
import { loadPlayerDetail, loadPlayerSummary } from '@/api/player-analysis'
import type { Comparison, Metric, PlayerDetail, PlayerSummary } from '@/api/player-analysis'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { RadarChart, type RadarSeries } from './RadarChart'
import './PlayerAnalysis.css'

export const positions: Record<string, string> = {
  Defender: 'Hậu vệ', Midfielder: 'Tiền vệ', Forward: 'Tiền đạo', Goalkeeper: 'Thủ môn',
}
const labels: Record<string, string> = { outfield: 'Tất cả', ...positions }
const comparisons = Object.keys(labels) as Comparison[]
const fallbackPortrait = '/api/catalog/photos/default.png'
const number = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const decimal = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
export const twoDecimals = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatMinutes(minutes: number, thresholds = { radar: 90, rank: 180 }) {
  const rounded = Math.round(minutes)
  return number.format(minutes < rounded && (rounded === thresholds.radar || rounded === thresholds.rank)
    ? Math.floor(minutes) : rounded)
}

// Chỉ số thiếu bị loại khỏi danh sách có nhãn do API trả về.
const missingLabels: Record<string, string> = {
  Goals: 'bàn thắng', XG: 'bàn kỳ vọng', AttemptAtGoal: 'cú sút', Assists: 'kiến tạo',
  NumberOfShotEndingSequences: 'góp vào pha dứt điểm', TakeOnsCompleted: 'rê qua người',
  PassesCompleted: 'chuyền đúng', passAccuracy: 'tỷ lệ chuyền đúng',
  LinebreaksAttemptedCompleted: 'đưa bóng xuyên tuyến', CompletedBallProgressions: 'đưa bóng lên phía trước',
  ReceptionsUnderPressure: 'nhận bóng khi bị ép', DefensivePressuresApplied: 'gây áp lực',
  ForcedTurnovers: 'buộc mất bóng', distanceKm: 'quãng đường', Sprints: 'lượt bứt tốc',
  TopSpeed: 'tốc độ tối đa', GoalkeeperSaves: 'cứu thua',
  GoalkeeperDefensiveActionsInsidePenaltyArea: 'can thiệp trong vòng cấm',
  GoalkeeperDefensiveActionsOutsidePenaltyArea: 'can thiệp ngoài vòng cấm',
}

function format(value: number | null, unit?: Metric['unit']) {
  if (value == null) return '—'
  if (unit === 'percent') return decimal.format(value) + '%'
  if (unit === 'kmh') return decimal.format(value) + ' km/h'
  if (unit === 'km90') return twoDecimals.format(value) + ' km'
  if (unit === 'per90') return twoDecimals.format(value)
  return number.format(value)
}

export function PlayerPortrait({ photoUrl }: { photoUrl?: string | null }) {
  return (
    <img key={photoUrl} className="fifa-portrait" src={photoUrl || fallbackPortrait} loading="lazy" alt=""
      onError={({ currentTarget }) => {
        if (currentTarget.getAttribute('src') !== fallbackPortrait) currentTarget.src = fallbackPortrait
        else currentTarget.style.visibility = 'hidden'
      }} />
  )
}

function PlayerHeader({ player, thresholds }: { player: PlayerDetail; thresholds: PlayerSummary['thresholds'] }) {
  const totals = player.profile === 'goalkeeper'
    ? [['GoalkeeperSaves', 'Cứu thua'], ['Passes', 'Đường chuyền'], ['YellowCards', 'Thẻ vàng']]
    : [['Goals', 'Bàn thắng'], ['Assists', 'Kiến tạo'], ['AttemptAtGoal', 'Cú sút'], ['XG', 'xG']]
  const minutes = formatMinutes(player.minutes, thresholds)
  return (
    <header className="analysis-header">
      <div className="analysis-profile">
        <PlayerPortrait photoUrl={player.photoUrl} />
        <div>
          <h2>{player.name}</h2>
          <p className="fifa-identity-meta">
            {player.flagUrl && <img className="fifa-flag" src={player.flagUrl} alt="" />}
            {player.teamLabel ?? player.teamName} · {labels[player.position]}
          </p>
          <p>{[player.jerseyNumber != null && `Số ${player.jerseyNumber}`, player.age != null && `${player.age} tuổi`]
            .filter(Boolean).join(' · ')}</p>
          <p>{player.matches} trận, {minutes} phút</p>
        </div>
      </div>
      {player.sample !== 'none' && (
        <dl className="analysis-totals" aria-label="Tổng ở giải">
          {totals.map(([key, label]) => {
            const value = player.totals[key]
            return <div key={key}><dt>{label}</dt><dd>{key === 'XG' && value != null ? twoDecimals.format(value) : format(value)}</dd></div>
          })}
        </dl>
      )}
      {player.sample === 'none' && <p>Chưa ra sân ở giải này.</p>}
      {player.sample === 'totals' && <p>Chỉ đá {minutes} phút, chưa đủ để so sánh.</p>}
      {player.sample === 'limited' && <p>Mới đá {minutes} phút, số liệu dễ dao động.</p>}
    </header>
  )
}

function Rank({ percent, position }: { percent: number; position: string }) {
  return (
    <div className="analysis-rank">
      <span aria-hidden="true"><span style={{ width: `${percent}%` }} /></span>
      {percent === 0 ? 'Nhóm thấp nhất' : percent === 100 ? 'Cao nhất' : `Cao hơn ${percent}% ${position}`}
    </div>
  )
}

type AnalysisData = { summary: PlayerSummary; player: PlayerDetail | null }

function Indicators({ summary, player, comparison }: AnalysisData & { comparison: Comparison }) {
  const goalkeeper = comparison === 'Goalkeeper'
  const profile = summary.profiles[goalkeeper ? 'goalkeeper' : 'outfield']
  const average = summary.averages[comparison]
  const league = summary.averages.outfield
  const metrics = profile.groups.flatMap(group => group.metrics)
  const axes = profile.axes.map(key => metrics.find(metric => metric.key === key)!)
  const position = player ? labels[player.position].toLowerCase() : ''
  const compareLeague = !player && !goalkeeper && comparison !== 'outfield'
  const averageName = comparison === 'outfield' ? 'Toàn giải (ngoài sân)' : labels[comparison]
  const primary = player ?? average
  const main: RadarSeries = {
    name: player?.name ?? averageName,
    kind: player ? 'player' : 'average',
    dashed: player?.sample === 'limited',
    values: axes.map(({ key }) => primary.radar?.[key] ?? null),
    displayValues: axes.map(({ key, unit }) => format(primary.values?.[key] ?? null, unit)),
  }
  const baseline = player ? average : compareLeague ? league : null
  const reference: RadarSeries | null = baseline && {
    name: compareLeague ? 'TB toàn giải (ngoài sân)' : `TB ${averageName.toLowerCase()}`,
    kind: 'average',
    dashed: true,
    values: axes.map(({ key }) => baseline.radar[key]),
    displayValues: axes.map(({ key, unit }) => format(baseline.values[key], unit)),
  }

  return (
    <>
      {axes.length >= 3 && (
        <figure className="analysis-chart">
          <RadarChart axes={axes} series={reference ? [main, reference] : [main]} />
          <figcaption>
            <span className="analysis-primary" data-kind={main.kind} data-dashed={main.dashed}>{main.name}</span>
            {reference && <span>{reference.name}</span>}
          </figcaption>
        </figure>
      )}
      <p className="analysis-note">Chỉ số mỗi 90 phút, trừ tỷ lệ chuyền đúng{!goalkeeper && ' và tốc độ tối đa'}.
        {axes.length >= 3 && ' Mép ngoài là mức của nhóm 5% cao nhất, tâm là nhóm 5% thấp nhất.'}
        {player?.sample === 'full' && ' Thứ hạng phần trăm luôn so với cầu thủ cùng vị trí.'}</p>
      {profile.groups.map(group => (
        <section key={group.id} className="analysis-group">
          <h3>{group.label}</h3>
          <dl>
            {group.metrics.map(({ key, label, unit }) => {
              const percent = player?.percentiles?.[key]
              return (
                <div key={key} className="analysis-metric">
                  <dt>{label}</dt>
                  <dd>{format(primary.values?.[key] ?? null, unit)}</dd>
                  {player && <dd className="analysis-average">TB {format(average.values[key], unit)}</dd>}
                  {percent != null && <dd className="analysis-percent"><Rank percent={percent} position={position} /></dd>}
                </div>
              )
            })}
          </dl>
        </section>
      ))}
      {player && (
        <footer className="analysis-note">Nguồn FIFA. So với {format(player.peers)} {position} đá từ {summary.thresholds.rank} phút.{' '}
          {goalkeeper ? 'Cứu thua ít có thể do đội ít bị sút, không có nghĩa là bắt kém.'
            : 'FIFA không công bố tắc bóng, cắt bóng và phá bóng.'}
        </footer>
      )}
    </>
  )
}

type ContentProps = AnalysisData & { comparison: Comparison; onCompare: (value: Comparison) => void }

function AnalysisContent({ summary, player, comparison, onCompare }: ContentProps) {
  const canCompare = !player || player.sample === 'full' || player.sample === 'limited'

  return (
    <>
      {player ? <PlayerHeader player={player} thresholds={summary.thresholds} /> : (
        <header className="analysis-header">
          <h2>Trung bình toàn giải</h2>
          <p>{format(summary.players.played)} cầu thủ đã ra sân</p>
          <div className="analysis-options" role="group" aria-label="Chọn vị trí">
            {comparisons.map(key => (
              <button key={key} type="button" aria-pressed={key === comparison} onClick={() => onCompare(key)}>{labels[key]}</button>
            ))}
          </div>
          {comparison === 'outfield' && <p>“Tất cả” gồm cầu thủ ngoài sân. Thủ môn có trục riêng.</p>}
        </header>
      )}
      {canCompare && player?.profile === 'outfield' && (
        <div className="analysis-options" role="group" aria-label="So với">
          So với
          <button type="button" aria-pressed={comparison === player.position}
            onClick={() => onCompare(player.position)}>{labels[player.position]}</button>
          <button type="button" aria-pressed={comparison === 'outfield'} onClick={() => onCompare('outfield')}>Toàn giải</button>
        </div>
      )}
      {summary.missingMetrics.length > 0 && (
        <p className="analysis-note">Thiếu số liệu: {summary.missingMetrics.map(key => missingLabels[key] ?? key).join(', ')}. Nhập lại dữ liệu FIFA để bổ sung.</p>
      )}
      {canCompare && <Indicators summary={summary} player={player} comparison={comparison} />}
      {!player && <p className="analysis-note">Bấm một cầu thủ trong bảng để so với trung bình.</p>}
    </>
  )
}

type AnalysisProps = { playerId?: string; narrow: boolean; onClear: () => void }

// Giữ bảng hoạt động nếu dữ liệu trả về làm khung phân tích gặp lỗi khi hiển thị.
export class PlayerAnalysis extends Component<AnalysisProps> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return <AnalysisPanel {...this.props} />
    return (
      <div className="player-analysis" role="alert">
        <p>Không hiện được phân tích cầu thủ.</p>
        <button type="button" onClick={() => this.setState({ failed: false })}>Thử lại</button>
      </div>
    )
  }
}

function AnalysisPanel({ playerId, narrow, onClear }: AnalysisProps) {
  const summary = useRef<PlayerSummary | null>(null)
  const players = useRef(new Map<string, PlayerDetail>())
  const [data, setData] = useState<AnalysisData | null>(null)
  const [comparison, setComparison] = useState<Comparison>('outfield')
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const panel = useRef<HTMLElement>(null)

  useEffect(() => {
    const request = new AbortController()
    const { signal } = request

    async function load() {
      setStatus('loading')
      const overview = summary.current ?? await loadPlayerSummary(signal)
      if (signal.aborted) return
      summary.current = overview
      const player = playerId ? players.current.get(playerId) ?? await loadPlayerDetail(playerId, signal) : null
      if (signal.aborted) return
      if (playerId && player) players.current.set(playerId, player)
      setData({ summary: overview, player })
      setComparison(player?.position ?? 'outfield')
      setStatus(playerId && !player ? 'missing' : 'ready')
    }

    load().catch(() => { if (!signal.aborted) setStatus('error') })
    return () => request.abort()
  }, [playerId, attempt])

  useEffect(() => {
    if (status !== 'loading' && panel.current) panel.current.scrollTop = 0
  }, [status, playerId])

  const content = (
    <div className="player-analysis" aria-busy={status === 'loading'}>
      {playerId && <button className="analysis-back" type="button" onClick={onClear}>Về trung bình giải</button>}
      {status === 'missing' ? <p role="status">Không tìm thấy cầu thủ này.</p>
        : status === 'error' ? (
          <div role="alert">
            <p>Không tải được phân tích cầu thủ.</p>
            <button type="button" onClick={() => setAttempt(attempt + 1)}>Thử lại</button>
          </div>
        ) : data ? <AnalysisContent {...data} comparison={comparison} onCompare={setComparison} />
          : <p role="status">Đang tải phân tích…</p>}
    </div>
  )

  if (!narrow) return <aside ref={panel} aria-label="Phân tích cầu thủ" className="analysis-panel">{content}</aside>
  if (!playerId) return (
    <details className="analysis-details">
      <summary>Trung bình toàn giải</summary>
      {content}
    </details>
  )
  return (
    <Sheet open onOpenChange={open => { if (!open) onClear() }}>
      <SheetContent side="bottom" className="analysis-sheet" showCloseButton={false} aria-describedby={undefined}>
        <SheetTitle className="sr-only">Phân tích cầu thủ</SheetTitle>
        {content}
      </SheetContent>
    </Sheet>
  )
}
