// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Tìm kiếm, thông báo và tài khoản trên thanh đầu trang

import { AccountAvatar } from './AccountAvatar'
import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { Bell, CircleHelp, Moon, Search, Settings } from 'lucide-react'
import { Popover } from 'radix-ui'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { sectionLabel } from '../data/demo-seats'
import type { SeatOffer } from '../data/demo-seats'
import { markNoticesSeen, noticeTime, noticeTitle, useNotices } from '../lib/notices'

type ToolbarActionsProps = {
  dark: boolean
  offers: readonly SeatOffer[]
  onSearch: (query: string) => void
  onLookup: (holdId: number) => void
  onSettings: () => void
  onHelp: () => void
  onToggleTheme: () => void
}

export function ToolbarActions({ dark, offers, onSearch, onLookup, onSettings, onHelp, onToggleTheme }: ToolbarActionsProps) {
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notices = useNotices()
  const unread = notices.some(notice => !notice.seen)
  const openingSettings = useRef(false)

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const term = query.trim()
    if (!term) return
    setSearchOpen(false)
    onSearch(term)
  }

  function searchForm(className?: string) {
    return (
      <form className={`toolbar-search-form ${className ?? ''}`} onSubmit={search}>
        <Search aria-hidden="true" />
        <Input type="search" aria-label="Tìm trận hoặc mã giữ vé" placeholder="Tìm trận hoặc mã giữ vé…" value={query}
          onChange={event => setQuery(event.target.value)} />
        <Button type="submit" variant="outline" className="toolbar-search-submit" aria-label="Tìm kiếm">↵</Button>
      </form>
    )
  }

  return (
    <div className="toolbar-actions">
      {searchForm('toolbar-search-desktop')}
      <Popover.Root open={searchOpen} onOpenChange={setSearchOpen}>
        <Popover.Trigger asChild>
          <Button className="toolbar-search-mobile toolbar-icon" type="button" variant="ghost" size="icon" aria-label="Mở tìm kiếm"><Search /></Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="toolbar-popover toolbar-search-popover" aria-label="Tìm kiếm" align="end" sideOffset={8}>
            {searchForm()}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Popover.Root open={notificationsOpen} onOpenChange={open => {
        setNotificationsOpen(open)
        // Khi đóng cũng đánh dấu, cho thông báo tới lúc danh sách đang mở.
        markNoticesSeen()
      }}>
        <Popover.Trigger asChild>
          <Button className="toolbar-icon toolbar-bell" type="button" variant="ghost" size="icon" aria-label={unread ? 'Thông báo, có thông báo mới' : 'Thông báo'}>
            <Bell aria-hidden="true" />{unread && <span className="toolbar-unread" aria-hidden="true" />}
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="toolbar-popover toolbar-notices" aria-label="Thông báo" align="end" sideOffset={8}>
            <h2>Thông báo</h2>
            {notices.length ? <ul>{notices.map(notice => (
              <li key={`${notice.holdId}-${notice.customerId}-${notice.kind}`}>
                <Button className="toolbar-notice" data-kind={notice.kind} variant="ghost" type="button" onClick={() => {
                  setNotificationsOpen(false)
                  onLookup(notice.holdId)
                }}><span>{noticeTitle(notice)}<small>{sectionLabel(offers, notice.sectionId)} · {noticeTime(notice.at)}</small></span></Button>
              </li>
            ))}</ul> : <p>Chưa có thông báo.</p>}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Popover.Root open={accountOpen} onOpenChange={setAccountOpen}>
        <Popover.Trigger asChild>
          <Button className="toolbar-account" variant="outline" size="icon" aria-label="Tài khoản và cài đặt">
            <AccountAvatar />
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className="toolbar-popover" aria-label="Tài khoản demo" align="end" sideOffset={8}
            onCloseAutoFocus={event => {
              if (openingSettings.current) {
                event.preventDefault()
                openingSettings.current = false
              }
            }}>
            <div className="toolbar-profile">
              <AccountAvatar />
              <div><strong>Khoa</strong><p>khoa@gmail.com · Tài khoản demo</p></div>
            </div>
            <Button className="toolbar-popover-row" variant="ghost" type="button" onClick={() => {
              openingSettings.current = true
              setAccountOpen(false)
              onSettings()
            }}><Settings aria-hidden="true" />Hồ sơ &amp; cài đặt</Button>
            <Button asChild className="toolbar-popover-row toolbar-theme" variant="ghost">
              <label><Moon aria-hidden="true" />Chế độ tối<Switch checked={dark} onCheckedChange={onToggleTheme} /></label>
            </Button>
            <Button className="toolbar-popover-row" variant="ghost" type="button" onClick={() => {
              setAccountOpen(false)
              onHelp()
            }}><CircleHelp aria-hidden="true" />Hướng dẫn sử dụng</Button>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
