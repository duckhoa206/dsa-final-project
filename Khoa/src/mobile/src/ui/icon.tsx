// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Biểu tượng SF Symbols trên iPhone, Material Symbols ở nơi khác

import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { useTheme } from './theme'

type Name = Exclude<SymbolViewProps['name'], string>
const both = (ios: Name['ios'], other: NonNullable<Name['web']>): Name => ({ ios, android: other, web: other })

const symbols = {
  next: both('chevron.right', 'chevron_right'),
  settings: both('gearshape', 'settings'),
  bell: both('bell', 'notifications'),
  chat: both('bubble.left.and.bubble.right', 'forum'),
  send: both('arrow.up', 'arrow_upward'),
  stop: both('stop.fill', 'stop'),
  plus: both('plus', 'add'),
  minus: both('minus', 'remove'),
  fit: both('arrow.up.left.and.arrow.down.right', 'fit_screen'),
  sort: both('arrow.up.arrow.down', 'swap_vert'),
  search: both('magnifyingglass', 'search'),
  clear: both('xmark.circle.fill', 'cancel'),
  expired: both('clock.badge.xmark', 'timer_off'),
  check: both('checkmark', 'check'),
  close: both('xmark', 'close'),
  warning: both('exclamationmark.triangle', 'warning'),
  offline: both('wifi.slash', 'wifi_off'),
  ticket: both('ticket', 'confirmation_number'),
  done: both('checkmark.circle.fill', 'check_circle'),
} as const

export type IconName = keyof typeof symbols

export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const theme = useTheme()
  return <SymbolView name={symbols[name]} size={size} tintColor={color ?? theme.ink} resizeMode="scaleAspectFit" />
}
