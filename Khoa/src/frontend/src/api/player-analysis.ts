// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Đọc trung bình giải và phân tích từng cầu thủ từ FIFA

export type Position = 'Defender' | 'Midfielder' | 'Forward' | 'Goalkeeper'
export type Comparison = 'outfield' | Position
export type Metric = { key: string; label: string; unit: 'per90' | 'percent' | 'km90' | 'kmh' }
type Values = Record<string, number | null>
type Profile = 'outfield' | 'goalkeeper'
type Average = { played: number; ranked: number; values: Values; radar: Values }

export type PlayerSummary = {
  source: string
  players: { total: number; played: number }
  thresholds: { radar: number; rank: number }
  missingMetrics: string[]
  profiles: Record<Profile, {
    groups: { id: string; label: string; metrics: Metric[] }[]
    axes: string[]
    scales: Record<string, { low: number | null; high: number | null }>
  }>
  averages: Record<Comparison, Average>
}

export type PlayerDetail = {
  id: string
  name: string
  teamCode: string
  teamName: string
  teamLabel: string | null
  position: Position
  profile: Profile
  jerseyNumber: number | null
  birthDate: string | null
  age: number | null
  photoUrl: string | null
  flagUrl: string | null
  matches: number
  minutes: number
  sample: 'none' | 'totals' | 'limited' | 'full'
  totals: Values
  values: Values | null
  radar: Values | null
  percentiles: Values | null
  peers: number
}

const path = '/api/statistics/players'

export async function loadPlayerSummary(signal: AbortSignal): Promise<PlayerSummary> {
  const response = await fetch(`${path}/summary`, { signal })
  if (!response.ok) throw new Error('Không tải được trung bình giải.')
  return response.json()
}

export async function loadPlayerDetail(id: string, signal: AbortSignal): Promise<PlayerDetail | null> {
  if (id === 'summary' || id === '.' || id === '..') return null
  const response = await fetch(`${path}/${encodeURIComponent(id)}`, { signal })
  if (response.status === 404) return null
  if (!response.ok) throw new Error('Không tải được phân tích cầu thủ.')
  return response.json()
}
