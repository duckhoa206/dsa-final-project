// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Trang hồ sơ và cài đặt ứng dụng đặt vé

import { Switch } from '@/components/ui/switch'
import type { BackgroundSettings } from '@/lib/background-settings'
import { AccountAvatar } from './AccountAvatar'
import { BackgroundSettingsPanel } from './BackgroundSettingsPanel'
import './SettingsPage.css'

type Theme = 'light' | 'dark'

export function SettingsPage({ theme, onThemeChange, background, onBackgroundChange }: {
  theme: Theme
  onThemeChange: (theme: Theme) => void
  background: BackgroundSettings
  onBackgroundChange: (settings: BackgroundSettings) => void
}) {
  return (
    <div className="settings-page">
      <section className="settings-surface settings-profile" aria-label="Tài khoản demo">
        <AccountAvatar />
        <div>
          <h2>Khoa</h2>
          <p>khoa@gmail.com · Tài khoản demo</p>
        </div>
      </section>
      <section aria-labelledby="appearance-heading">
        <h2 id="appearance-heading">Giao diện</h2>
        <label className="settings-surface settings-appearance">
          Chế độ tối
          <Switch checked={theme === 'dark'} onCheckedChange={dark => onThemeChange(dark ? 'dark' : 'light')} />
        </label>
      </section>
      <section aria-labelledby="application-heading">
        <h2 id="application-heading">Ứng dụng</h2>
        <dl className="settings-surface settings-info">
          <div><dt>Ngôn ngữ</dt><dd>Tiếng Việt</dd></div>
          <div><dt>Sơ đồ mặc định</dt><dd>2D</dd></div>
        </dl>
      </section>
      <details className="settings-surface settings-advanced">
        <summary>Nâng cao: hiệu ứng nền chuyển động</summary>
        <BackgroundSettingsPanel settings={background} onChange={onBackgroundChange} />
      </details>
    </div>
  )
}
