// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Bảng xếp hạng và thống kê tổng quan World Cup

import { ArrowRight, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import type { TournamentStats } from '@/data/world-cup'
import { TournamentScale, TournamentStandingsTable, TournamentStatistics, useTeamFlags } from './TournamentSchedule'
import { replaceQuery } from '@/lib/routes'
import './TournamentDetails.css'

const fifaStatsUrl = 'https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/statistics'
const detailGroups: Record<string, { team: string; player: string }> = {
  goals: { team: 'gct_attack', player: 'gcp_top_scorer' },
  assists: { team: 'gct_attack', player: 'gcp_attack' },
  saves: { team: 'gct_goalkeeping', player: 'gcp_goalkeeping' },
  'clean-sheets': { team: 'gct_goalkeeping', player: 'gcp_goalkeeping' },
  shots: { team: 'gct_attack', player: 'gcp_attack' },
  xg: { team: 'gct_attack', player: 'gcp_attack' },
}

export function TournamentDetails({ page, statistics, initialMetric, onOpenDetails }: {
  page: 'standings' | 'tournament-statistics'
  statistics: TournamentStats
  initialMetric?: string
  onOpenDetails: (page: 'team-statistics' | 'player-statistics', group?: string) => void
}) {
  const flags = useTeamFlags()
  const standingsOnly = page === 'standings'
  const [metric, setMetric] = useState(initialMetric ?? statistics.leaderboards[0]?.id)
  const groups = detailGroups[metric ?? ''] ?? detailGroups.goals

  return (
    <section className="tournament-detail" aria-label={standingsOnly ? 'Kết quả chung cuộc' : 'Tổng quan số liệu'}>
      <div className="tournament-detail-toolbar">
        <p>{standingsOnly
          ? `Thứ hạng chung cuộc của ${statistics.standings.length} đội tại FIFA World Cup 2026.`
          : 'Quy mô giải và các đội tuyển, cầu thủ dẫn đầu theo từng chỉ số.'}</p>
        <a className="tournament-source" href={fifaStatsUrl} target="_blank" rel="noreferrer">
          Trung tâm thống kê FIFA <ExternalLink aria-hidden="true" />
        </a>
      </div>
      <nav className="tournament-detail-links" aria-label="Thống kê chi tiết">
        <Button variant="outline" onClick={() => onOpenDetails('team-statistics', groups.team)}>
          Thống kê đội tuyển <ArrowRight aria-hidden="true" />
        </Button>
        {!standingsOnly && <Button variant="outline" onClick={() => onOpenDetails('player-statistics', groups.player)}>
          Thống kê cầu thủ <ArrowRight aria-hidden="true" />
        </Button>}
      </nav>
      {standingsOnly ? (
        <TournamentStandingsTable standings={statistics.standings} flags={flags} source={statistics.standingsSource} />
      ) : (
        <>
          <TournamentScale totals={statistics.totals} source={statistics.totalsSource} />
          <TournamentStatistics leaderboards={statistics.leaderboards} flags={flags}
            initialMetric={initialMetric} onMetricChange={id => { setMetric(id); replaceQuery({ muc: id }) }} />
        </>
      )}
    </section>
  )
}
