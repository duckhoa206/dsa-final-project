// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Đường dẫn của từng trang

import type { Page } from '../components/SidebarNavigation'

export type Route = { page: Page; section?: string; code?: string }

const paths: Record<Page, string> = {
  overview: '/',
  schedule: '/lich-thi-dau',
  booking: '/dat-ve',
  lookup: '/tra-ve',
  standings: '/thong-ke/bang-xep-hang',
  'tournament-statistics': '/thong-ke/giai-dau',
  'team-statistics': '/thong-ke/doi-tuyen',
  'player-statistics': '/thong-ke/cau-thu',
  help: '/huong-dan',
  settings: '/cai-dat',
}
const home: Page = 'overview'

export function parseRoute({ pathname, search }: { pathname: string; search: string }): Route {
  const path = pathname.replace(/\/+$/, '') || '/'
  const page = (Object.keys(paths) as Page[]).find(key => paths[key] === path) ?? home
  const query = new URLSearchParams(search)
  return { page, section: query.get('muc') ?? undefined, code: query.get('ma') ?? undefined }
}

// Ghi bộ lọc đang chọn lên địa chỉ hiện tại, không thêm mục vào lịch sử.
export function replaceQuery(values: Record<string, string | undefined>) {
  const url = new URL(window.location.href)
  for (const [key, value] of Object.entries(values)) {
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  window.history.replaceState(null, '', url.pathname + url.search)
}

export function routePath({ page, section, code }: Route): string {
  const query = new URLSearchParams()
  if (section) query.set('muc', section)
  if (code) query.set('ma', code)
  const text = query.toString()
  return paths[page] + (text ? `?${text}` : '')
}
