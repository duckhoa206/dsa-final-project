// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Bảng thống kê đội tuyển và cầu thủ World Cup

import { useEffect, useMemo, useState } from 'react'
import { ArrowDown, ArrowDownUp, ArrowUp, ExternalLink, Search } from 'lucide-react'
import { Tabs } from 'radix-ui'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { loadFifaStatistics } from '@/api/fifa-statistics'
import type { StatisticGroup, StatisticRow, StatisticsDataset, StatisticsKind } from '@/api/fifa-statistics'
import { replaceQuery } from '@/lib/routes'
import './FifaStatistics.css'

const pageSize = 12
const fallbackPortrait = '/api/catalog/photos/default.png'
const formatNumber = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const collator = new Intl.Collator('vi', { sensitivity: 'base', numeric: true })
const positions: Record<string, string> = {
  Goalkeeper: 'Thủ môn', Defender: 'Hậu vệ', Midfielder: 'Tiền vệ', Forward: 'Tiền đạo',
}

function normalize(value: string) {
  return value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd')
}

function RowIdentity({ row, player }: { row: StatisticRow; player: boolean }) {
  return (
    <div className="fifa-identity">
      {player && <img className="fifa-portrait" src={row.photoUrl || fallbackPortrait} loading="lazy" alt=""
        onError={({ currentTarget }) => {
          if (currentTarget.getAttribute('src') !== fallbackPortrait) currentTarget.src = fallbackPortrait
          else currentTarget.style.visibility = 'hidden'
        }} />}
      {!player && row.flagUrl && <img className="fifa-flag" src={row.flagUrl} loading="lazy" alt="" />}
      <span>
        <span className="fifa-identity-name">{player ? row.name : row.teamLabel ?? row.name}</span>
        <span className="fifa-identity-meta">
          {player && row.flagUrl && <img className="fifa-flag" src={row.flagUrl} loading="lazy" alt="" />}
          {player ? row.teamLabel ?? row.teamName : row.teamCode}
          {player && row.position && positions[row.position] && ` · ${positions[row.position]}`}
        </span>
      </span>
    </div>
  )
}

type Sort = { key: string; descending: boolean }

function StatisticsTable({ group, kind }: { group: StatisticGroup; kind: StatisticsKind }) {
  const [query, setQuery] = useState('')
  const [team, setTeam] = useState('')
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<Sort | null>(() => {
    const primary = group.columns.find(column => group.rows.some(row => row.values[column.key] != null))
    return group.id !== 'gcp_top_scorer' && primary ? { key: primary.key, descending: true } : null
  })
  const player = kind === 'player'
  const teams = useMemo(() => Array.from(new Map(group.rows.map(row => [row.teamCode, row.teamLabel ?? row.teamName])))
    .sort(([, first], [, second]) => collator.compare(first, second)), [group.rows])
  const filtered = useMemo(() => {
    const terms = normalize(query).trim().split(/\s+/).filter(Boolean)
    const rows = group.rows.filter(row => (!team || row.teamCode === team) &&
      terms.every(term => normalize(`${row.name} ${row.teamName} ${row.teamLabel ?? ''} ${row.teamCode}`).includes(term)))
    if (!sort) return rows
    return rows.sort((first, second) => {
      const a = first.values[sort.key]
      const b = second.values[sort.key]
      if (a == null) return b == null ? 0 : 1
      if (b == null) return -1
      const order = typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b))
      return sort.descending ? -order : order
    })
  }, [group.rows, query, team, sort])
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const offset = (page - 1) * pageSize
  const entity = player ? 'cầu thủ' : 'đội tuyển'

  function changeSort(key: string) {
    setSort(current => ({ key, descending: current?.key !== key || !current.descending }))
    setPage(1)
  }

  return (
    <>
      <div className="fifa-controls">
        <div className="fifa-search">
          <Search size={17} aria-hidden="true" />
          <Input type="search" aria-label={`Tìm ${entity}`} placeholder={`Tìm ${entity}…`} value={query}
            onChange={event => { setQuery(event.target.value); setPage(1) }} />
        </div>
        {player && (
          <select className="fifa-team-filter" aria-label="Lọc theo đội tuyển" value={team}
            onChange={event => { setTeam(event.target.value); setPage(1) }}>
            <option value="">Tất cả đội tuyển</option>
            {teams.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        )}
        <p role="status">{formatNumber.format(filtered.length)} {entity}</p>
      </div>
      <p className="fifa-table-hint">Vuốt ngang bảng để xem thêm chỉ số.</p>
      <div className="fifa-table-viewport" role="region" aria-label={`Bảng ${group.label.toLowerCase()}`} tabIndex={0}>
        <table className="fifa-table" aria-label={`Thống kê ${group.label.toLowerCase()}`}>
          <thead>
            <tr>
              <th scope="col" className="fifa-name-column">{player ? 'Cầu thủ' : 'Đội tuyển'}</th>
              {group.columns.map(column => {
                const active = sort?.key === column.key
                const direction = active ? (sort.descending ? 'descending' : 'ascending') : undefined
                const Icon = active ? (sort.descending ? ArrowDown : ArrowUp) : ArrowDownUp
                return (
                  <th scope="col" key={column.key} aria-sort={direction}>
                    <button onClick={() => changeSort(column.key)} type="button">
                      {column.label}<Icon size={13} aria-hidden="true" />
                    </button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(offset, offset + pageSize).map(row => (
              <tr key={row.id}>
                <th scope="row" className="fifa-name-column"><RowIdentity row={row} player={player} /></th>
                {group.columns.map(({ key }) => {
                  const value = row.values[key]
                  return <td key={key} aria-label={value == null ? 'Chưa có số liệu' : undefined}>
                    {typeof value === 'number' ? formatNumber.format(value) : value ?? '—'}
                  </td>
                })}
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={group.columns.length + 1}>Không tìm thấy {entity} phù hợp.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="fifa-pagination">
        <span>{filtered.length ? `${formatNumber.format(offset + 1)}–${formatNumber.format(Math.min(offset + pageSize, filtered.length))} / ${formatNumber.format(filtered.length)}` : '0 kết quả'}</span>
        <nav className="fifa-page-buttons" aria-label="Phân trang thống kê">
          <Button size="sm" variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</Button>
          <span aria-live="polite">{page}/{pages}</span>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Trang sau</Button>
        </nav>
      </div>
    </>
  )
}

export function FifaStatistics({ kind, initialGroup }: { kind: StatisticsKind; initialGroup?: string }) {
  const [dataset, setDataset] = useState<StatisticsDataset | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState('')
  const [active, setActive] = useState('')

  useEffect(() => {
    const request = new AbortController()
    loadFifaStatistics(kind, request.signal).then(
      data => {
        if (request.signal.aborted) return
        setDataset(data)
        setActive(data.groups.find(group => group.id === initialGroup)?.id ?? data.groups[0]?.id ?? '')
      },
      reason => { if (!request.signal.aborted) setError(reason instanceof Error ? reason.message : 'Không tải được thống kê FIFA.') },
    )
    return () => request.abort()
  }, [kind, initialGroup, attempt])

  if (error) return (
    <div className="retry">
      <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
      <Button variant="outline" onClick={() => { setError(''); setAttempt(attempt + 1) }}>Thử lại</Button>
    </div>
  )
  if (!dataset) return <p role="status">Đang tải thống kê FIFA…</p>
  if (!dataset.groups.length) return <p>Chưa có nhóm thống kê.</p>

  return (
    <Card className="fifa-panel">
      <Tabs.Root value={active} onValueChange={id => { setActive(id); replaceQuery({ muc: id }) }}>
        <div className="fifa-panel-header">
          <Tabs.List className="fifa-tabs" aria-label="Nhóm chỉ số FIFA">
            {dataset.groups.map(group => <Tabs.Trigger key={group.id} value={group.id}>{group.label}</Tabs.Trigger>)}
          </Tabs.List>
          <a href={dataset.source} className="fifa-source" target="_blank" rel="noreferrer">
            Nguồn FIFA <ExternalLink size={13} aria-hidden="true" />
          </a>
        </div>
        {dataset.groups.map(group => (
          <Tabs.Content key={group.id} value={group.id}>
            {active === group.id && <StatisticsTable group={group} kind={kind} />}
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </Card>
  )
}
