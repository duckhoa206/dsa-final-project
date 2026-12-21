// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 16/12/2026
// Nội dung: Danh mục World Cup 2026 cho đồ án DSA

export const fifaResultsUrl = 'https://www.fifa.com/en/tournaments/mens/worldcup/2026/articles/knockout-stage-match-schedule-bracket'

export const stages = ['Vòng bảng', 'Vòng 32 đội', 'Vòng 16 đội', 'Tứ kết', 'Bán kết', 'Tranh hạng ba', 'Chung kết'] as const
export type Stage = typeof stages[number]

export type Match = {
  number: number
  stage: Stage
  date: string
  home: string
  away: string
  score: string
  group_name?: string | null
  extra_time?: boolean
  home_penalties?: number | null
  away_penalties?: number | null
  stadium: string
}

// Match dates follow the stadium's local calendar, as published by FIFA.
export const knockoutMatches: readonly Match[] = [
  { number: 97, stage: 'Tứ kết', date: '2026-07-09', home: 'Pháp', away: 'Ma Rốc', score: '2–0', stadium: 'Boston Stadium' },
  { number: 98, stage: 'Tứ kết', date: '2026-07-10', home: 'Tây Ban Nha', away: 'Bỉ', score: '2–1', stadium: 'Los Angeles Stadium' },
  { number: 99, stage: 'Tứ kết', date: '2026-07-11', home: 'Na Uy', away: 'Anh', score: '1–2 (hiệp phụ)', stadium: 'Miami Stadium' },
  { number: 100, stage: 'Tứ kết', date: '2026-07-11', home: 'Argentina', away: 'Thụy Sĩ', score: '3–1 (hiệp phụ)', stadium: 'Kansas City Stadium' },
  { number: 101, stage: 'Bán kết', date: '2026-07-14', home: 'Pháp', away: 'Tây Ban Nha', score: '0–2', stadium: 'Dallas Stadium' },
  { number: 102, stage: 'Bán kết', date: '2026-07-15', home: 'Anh', away: 'Argentina', score: '1–2', stadium: 'Atlanta Stadium' },
  { number: 103, stage: 'Tranh hạng ba', date: '2026-07-18', home: 'Pháp', away: 'Anh', score: '4–6', stadium: 'Miami Stadium' },
  { number: 104, stage: 'Chung kết', date: '2026-07-19', home: 'Tây Ban Nha', away: 'Argentina', score: '1–0 (hiệp phụ)', stadium: 'New York New Jersey Stadium' },
]

export const finalMatchNumber = 104

// Placements and tournament totals follow FIFA's final results.
export const finalStandings = [
  { team: 'Tây Ban Nha', position: 'Vô địch' },
  { team: 'Argentina', position: 'Á quân' },
  { team: 'Anh', position: 'Hạng ba' },
  { team: 'Pháp', position: 'Hạng tư' },
] as const

export const tournamentTotals = [
  { value: 48, label: 'Đội tuyển' },
  { value: 104, label: 'Trận đấu' },
  { value: 16, label: 'Thành phố' },
  { value: 308, label: 'Bàn thắng' },
  { value: 308 / 104, label: 'Bàn/trận' },
] as const

export const fifaTournamentNumbersUrl = 'https://inside.fifa.com/tournament-organisation/fifa-world-cup-2026-by-the-numbers/on-the-pitch'
const fifaKeyStatsUrl = 'https://www.fifa.com/en/articles/fifa-world-cup-key-statistics'
const fifaStatsHubUrl = 'https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/statistics'

type StatEntry = { team: string; value: number; player?: string | null }

type StatLeaderboard = {
  id: string
  label: string
  source: string
  description?: string | null
  entries: readonly StatEntry[]
}

// Each leaderboard uses one FIFA source and includes every tie in the displayed positions.
export const tournamentLeaderboards: readonly StatLeaderboard[] = [
  {
    id: 'goals',
    label: 'Ghi bàn',
    source: `${fifaStatsHubUrl}/player-statistics`,
    entries: [
      { player: 'Kylian Mbappé', team: 'Pháp', value: 10 },
      { player: 'Lionel Messi', team: 'Argentina', value: 8 },
      { player: 'Jude Bellingham', team: 'Anh', value: 7 },
      { player: 'Erling Haaland', team: 'Na Uy', value: 7 },
      { player: 'Ousmane Dembélé', team: 'Pháp', value: 6 },
      { player: 'Harry Kane', team: 'Anh', value: 6 },
    ],
  },
  {
    id: 'assists',
    label: 'Kiến tạo',
    source: 'https://www.fifa.com/en/tournaments/mens/worldcup/canadamexicousa2026/articles/most-assists-top-assisters',
    entries: [
      { player: 'Michael Olise', team: 'Pháp', value: 7 },
      { player: 'Martin Ødegaard', team: 'Na Uy', value: 4 },
      { player: 'Kylian Mbappé', team: 'Pháp', value: 4 },
      { player: 'Brahim Díaz', team: 'Ma Rốc', value: 4 },
      { player: 'Bruno Guimarães', team: 'Brazil', value: 4 },
      { player: 'Lionel Messi', team: 'Argentina', value: 4 },
    ],
  },
  {
    id: 'saves',
    label: 'Cứu thua',
    source: fifaKeyStatsUrl,
    entries: [
      { player: 'Orlando Gill', team: 'Paraguay', value: 28 },
      { player: 'Eloy Room', team: 'Curaçao', value: 21 },
      { player: 'Emiliano Martínez', team: 'Argentina', value: 20 },
      { player: 'Gregor Kobel', team: 'Thụy Sĩ', value: 20 },
      { player: 'Diogo Costa', team: 'Bồ Đào Nha', value: 20 },
    ],
  },
  {
    id: 'clean-sheets',
    label: 'Giữ sạch lưới',
    source: fifaKeyStatsUrl,
    entries: [
      { team: 'Tây Ban Nha', value: 7 },
      { team: 'Pháp', value: 4 },
      { team: 'Colombia', value: 4 },
      { team: 'Mexico', value: 4 },
    ],
  },
  {
    id: 'shots',
    label: 'Sút trúng đích',
    source: `${fifaStatsHubUrl}/team-statistics`,
    entries: [
      { team: 'Pháp', value: 59 },
      { team: 'Tây Ban Nha', value: 54 },
      { team: 'Anh', value: 52 },
      { team: 'Argentina', value: 46 },
    ],
  },
  {
    id: 'xg',
    label: 'Bàn thắng kỳ vọng',
    description: 'xG ước tính số bàn dựa trên khả năng ghi bàn của từng cú sút.',
    source: fifaStatsHubUrl,
    entries: [
      { team: 'Tây Ban Nha', value: 17.48 },
      { team: 'Pháp', value: 16.78 },
      { team: 'Argentina', value: 15.45 },
      { team: 'Anh', value: 15.03 },
      { team: 'Brazil', value: 10.88 },
    ],
  },
]

export type TournamentStats = {
  standings: readonly { team: string; position: string; rank?: number }[]
  standingsSource?: string
  totalsSource?: string
  totals: readonly { label: string; value: number }[]
  leaderboards: readonly StatLeaderboard[]
}
