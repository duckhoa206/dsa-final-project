// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 17/12/2026
// Nội dung: Điều khiển riêng các lớp nền Gradient và Liquid Ether

import { useId } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Tabs } from 'radix-ui'
import { Button } from '@/components/ui/button'
import {
  defaultGradient, defaultLiquid, gradientBlends, gradientPaletteLimit, gradientRanges,
  liquidLightModes, liquidPaletteLimit, liquidPresets, liquidRanges,
} from '@/lib/background-settings'
import type { BackgroundSettings } from '@/lib/background-settings'
import './BackgroundSettingsPanel.css'

const format = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })
const presetLabels = { ether: 'Ether', soft: 'Dịu', vivid: 'Rõ nét' }

function ColorControl({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="background-color-control">
      <span>{label}</span>
      <input type="color" value={value} onChange={event => onChange(event.target.value)} />
    </label>
  )
}

function Palette({ label, colors, max, onChange }: { label: string; colors: string[]; max: number; onChange: (colors: string[]) => void }) {
  return (
    <fieldset className="background-palette">
      <legend>{label}</legend>
      <div className="background-palette-colors">
        {colors.map((color, index) => (
          <input key={index} type="color" aria-label={`${label} ${index + 1}`} value={color}
            onChange={event => onChange(colors.map((current, slot) => slot === index ? event.target.value : current))} />
        ))}
      </div>
      <div className="background-palette-actions">
        <Button type="button" size="icon-sm" variant="outline" aria-label={`Bớt ${label.toLowerCase()}`} disabled={colors.length <= 1}
          onClick={() => onChange(colors.slice(0, -1))}><Minus aria-hidden="true" /></Button>
        <Button type="button" size="icon-sm" variant="outline" aria-label={`Thêm ${label.toLowerCase()}`} disabled={colors.length >= max}
          onClick={() => onChange([...colors, colors[colors.length - 1]])}><Plus aria-hidden="true" /></Button>
      </div>
    </fieldset>
  )
}

type Range = { label: string; min: number; max: number; step: number; unit?: string }

function RangeControl({ label, min, max, step, unit = '', value, onChange }: Range & { value: number; onChange: (value: number) => void }) {
  const id = useId()
  return (
    <div className="background-range">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{format.format(value)}{unit}</output>
      <input id={id} type="range" min={min} max={max} step={step} value={value}
        onChange={event => onChange(event.target.valueAsNumber)} />
    </div>
  )
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="background-toggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={event => onChange(event.target.checked)} />
    </label>
  )
}

export function BackgroundSettingsPanel({ settings, onChange }: {
  settings: BackgroundSettings
  onChange: (settings: BackgroundSettings) => void
}) {
  const { gradient, liquid } = settings
  const setGradient = (patch: Partial<typeof gradient>) => onChange({ ...settings, gradient: { ...gradient, ...patch } })
  const setLiquid = (patch: Partial<typeof liquid>) => onChange({ ...settings, liquid: { ...liquid, ...patch } })
  const preset = Object.entries(liquidPresets).find(([, values]) =>
    (Object.keys(values) as (keyof typeof values)[]).every(key => liquid[key] === values[key]),
  )?.[0] ?? 'custom'

  return (
    <section className="background-settings" aria-labelledby="background-heading">
      <h2 id="background-heading">Hiệu ứng nền</h2>
      <Tabs.Root className="background-settings-card" defaultValue="gradient">
        <Tabs.List className="background-settings-tabs" aria-label="Lớp nền">
          <Tabs.Trigger value="gradient">Gradient</Tabs.Trigger>
          <Tabs.Trigger value="liquid">Liquid Ether</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content className="background-settings-panel" value="gradient">
          <div className="background-panel-actions">
            <Toggle label="Hiện Gradient" checked={gradient.enabled} onChange={enabled => setGradient({ enabled })} />
            <Button type="button" size="sm" variant="outline" onClick={() => setGradient(defaultGradient)}>Đặt lại Gradient</Button>
          </div>
          <div className="background-color-grid">
            <ColorControl label="Màu đầu nền" value={gradient.startColor} onChange={startColor => setGradient({ startColor })} />
            <ColorControl label="Màu cuối nền" value={gradient.endColor} onChange={endColor => setGradient({ endColor })} />
            <ColorControl label="Màu theo chuột" value={gradient.pointerColor} onChange={pointerColor => setGradient({ pointerColor })} />
          </div>
          <Palette label="Màu quầng Gradient" colors={gradient.colors} max={gradientPaletteLimit}
            onChange={colors => setGradient({ colors })} />
          <label className="background-select">
            <span>Chế độ hòa trộn</span>
            <select value={gradient.blend} onChange={event => setGradient({ blend: event.target.value })}>
              {Object.entries(gradientBlends).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <div className="background-control-grid">
            {(Object.keys(gradientRanges) as (keyof typeof gradientRanges)[]).map(key => (
              <RangeControl key={key} {...gradientRanges[key]} value={gradient[key]} onChange={value => setGradient({ [key]: value })} />
            ))}
          </div>
          <Toggle label="Chuyển động tự động" checked={gradient.animate} onChange={animate => setGradient({ animate })} />
          <Toggle label="Quầng theo chuột" checked={gradient.interactive} onChange={interactive => setGradient({ interactive })} />
          {gradient.interactive && liquid.enabled && liquid.mouseForce > 0 && (
            <p className="background-settings-note">Liquid Ether ưu tiên phản hồi chuột khi lực chuột lớn hơn 0.</p>
          )}
        </Tabs.Content>
        <Tabs.Content className="background-settings-panel" value="liquid">
          <div className="background-panel-actions">
            <Toggle label="Hiện Liquid Ether" checked={liquid.enabled} onChange={enabled => setLiquid({ enabled })} />
            <Button type="button" size="sm" variant="outline" onClick={() => setLiquid(defaultLiquid)}>Đặt lại Liquid Ether</Button>
          </div>
          <Palette label="Màu Liquid Ether" colors={liquid.colors} max={liquidPaletteLimit} onChange={colors => setLiquid({ colors })} />
          <label className="background-select">
            <span>Cấu hình sẵn</span>
            <select value={preset} onChange={event => {
              const key = event.target.value
              if (Object.hasOwn(liquidPresets, key)) setLiquid(liquidPresets[key as keyof typeof liquidPresets])
            }}>
              <option value="custom" disabled>Tùy chỉnh</option>
              {Object.entries(presetLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <div className="background-control-grid">
            {(Object.keys(liquidRanges) as (keyof typeof liquidRanges)[]).map(key => (
              <RangeControl key={key} {...liquidRanges[key]} value={liquid[key]} onChange={value => setLiquid({ [key]: value })} />
            ))}
          </div>
          <Toggle label="Tự chạy" checked={liquid.autoDemo} onChange={autoDemo => setLiquid({ autoDemo })} />
          <Toggle label="Bùng sáng khi bấm" checked={liquid.clickBurst} onChange={clickBurst => setLiquid({ clickBurst })} />
          <Toggle label="Phản xạ ở mép" checked={liquid.bounceEdges} onChange={bounceEdges => setLiquid({ bounceEdges })} />
          <Toggle label="Hiệu ứng mở đầu" checked={liquid.intro} onChange={intro => setLiquid({ intro })} />
          <label className="background-select">
            <span>Chế độ mực sáng</span>
            <select value={liquid.lightMode} onChange={event => setLiquid({ lightMode: event.target.value })}>
              {Object.entries(liquidLightModes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </Tabs.Content>
      </Tabs.Root>
    </section>
  )
}
