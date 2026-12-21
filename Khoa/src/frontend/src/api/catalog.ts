// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 20/12/2026
// Nội dung: Đọc danh mục World Cup từ FastAPI

import type mockGeometry from '@/assets/stadium-sections.json'
import type { SeatOffer } from '@/data/demo-seats'
import type { Match, TournamentStats } from '@/data/world-cup'

export type StadiumGeometry = typeof mockGeometry
export type PitchPhoto = { url: string; source: string; author: string; license_url: string }

type Catalog = {
  matches: Match[]
  statistics: TournamentStats
  stadium: { geometry: StadiumGeometry; offers: (SeatOffer & { sectionId: string })[]; pitch_photo?: PitchPhoto | null }
}

async function readCatalog<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/catalog/${path}`, { signal })
  if (!response.ok) throw new Error('Không tải được danh mục World Cup.')
  return await response.json() as T
}

export async function loadCatalog(signal: AbortSignal): Promise<Catalog> {
  const [matches, statistics, stadium] = await Promise.all([
    readCatalog<Catalog['matches']>('matches', signal),
    readCatalog<Catalog['statistics']>('statistics', signal),
    readCatalog<Catalog['stadium']>('stadiums/metlife', signal),
  ])
  return { matches, statistics, stadium }
}

export async function loadTeamFlags(signal: AbortSignal): Promise<Record<string, string>> {
  const response = await fetch('/api/statistics/flags', { signal })
  if (!response.ok) throw new Error('Không tải được cờ đội tuyển.')
  return await response.json() as Record<string, string>
}
