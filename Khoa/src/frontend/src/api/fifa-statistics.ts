// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Đọc dữ liệu thống kê FIFA đã nhập vào SQLite

export type StatisticsKind = 'team' | 'player'
export type StatisticValue = number | string | null
export type StatisticRow = {
  id: string
  name: string
  teamCode: string
  teamName: string
  teamLabel?: string | null
  position?: string
  jerseyNumber?: number
  birthDate?: string | null
  photoUrl?: string
  flagUrl?: string
  values: Record<string, StatisticValue>
}
export type StatisticGroup = {
  id: string
  label: string
  columns: { key: string; label: string }[]
  rows: StatisticRow[]
}
export type StatisticsDataset = { source: string; groups: StatisticGroup[] }

export async function loadFifaStatistics(kind: StatisticsKind, signal: AbortSignal, preview = false): Promise<StatisticsDataset> {
  const response = await fetch(`/api/statistics/${kind}${preview ? '?preview=true' : ''}`, { signal })
  if (response.status === 503) throw new Error('Chưa có bảng thống kê FIFA. Hãy nhập dữ liệu vào SQLite rồi thử lại.')
  if (!response.ok) throw new Error('Không tải được thống kê FIFA. Hãy thử lại.')
  return await response.json() as StatisticsDataset
}
