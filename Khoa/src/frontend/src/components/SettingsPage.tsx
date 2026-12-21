// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 17/12/2026
// Nội dung: Trang hồ sơ và cài đặt ứng dụng đặt vé

import { Field } from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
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
      <div className="settings-columns">
        <div className="settings-column">
          <section aria-labelledby="appearance-heading">
            <h2 id="appearance-heading">Giao diện</h2>
            <Field className="settings-surface settings-appearance">
              <span id="theme-label">Chế độ hiển thị</span>
              <RadioGroup className="settings-themes" aria-labelledby="theme-label" value={theme}
                onValueChange={value => { if (value === 'light' || value === 'dark') onThemeChange(value) }}>
                <label><RadioGroupItem value="light" /> Sáng</label>
                <label><RadioGroupItem value="dark" /> Tối</label>
              </RadioGroup>
            </Field>
          </section>
          <section aria-labelledby="application-heading">
            <h2 id="application-heading">Ứng dụng</h2>
            <dl className="settings-surface settings-info">
              <div><dt>Ngôn ngữ</dt><dd>Tiếng Việt</dd></div>
              <div><dt>Sơ đồ mặc định</dt><dd>2D</dd></div>
            </dl>
          </section>
        </div>
        <BackgroundSettingsPanel settings={background} onChange={onBackgroundChange} />
      </div>
    </div>
  )
}
