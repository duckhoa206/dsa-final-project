// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Màu, cỡ chữ và khoảng cách dùng chung

import { useColorScheme } from 'react-native'

const light = {
  background: '#f3f5f7',
  card: '#ffffff',
  ink: '#1b2430',
  muted: '#5b6773',
  line: '#d9dfe6',
  input: '#7b8794',
  soft: '#e9edf1',
  primary: '#f77a0b',
  onPrimary: '#1b2430',
  accent: '#b74c08',
  accentSoft: '#fff1e4',
  danger: '#b42318',
  dangerSoft: '#fdecea',
  // Dải trận đấu và vé đã xác nhận là nơi duy nhất có nền xanh sân.
  pitch: '#0f3d2e',
  onPitch: '#ffffff',
  pitchSoft: '#b7cfc3',
  sold: '#2f7d52',
  map: {
    floor: '#eef1f4', tier1: '#d7dce4', tier2: '#c8d0db', tier3: '#b9c4d1',
    line: '#f9fafc', text: '#25324a', open: '#ffc18b', openLine: '#f77a0b',
    selected: '#9fd8f7', selectedLine: '#075985',
  },
}

export type Palette = typeof light

const dark: Palette = {
  background: '#12181f',
  card: '#1a222c',
  ink: '#e8edf2',
  muted: '#a3b0bd',
  line: '#2e3945',
  input: '#728091',
  soft: '#232d38',
  primary: '#f77a0b',
  onPrimary: '#1b2430',
  accent: '#ff9a45',
  accentSoft: '#3a2a1e',
  danger: '#ffaba5',
  dangerSoft: '#3b2023',
  pitch: '#0f3d2e',
  onPitch: '#ffffff',
  pitchSoft: '#b7cfc3',
  sold: '#4da676',
  map: {
    floor: '#191d25', tier1: '#3c4656', tier2: '#354050', tier3: '#303949',
    line: '#778498', text: '#edf0f4', open: '#865022', openLine: '#f77a0b',
    selected: '#15648c', selectedLine: '#bfe9ff',
  },
}

export const fonts = {
  regular: 'BeVietnamPro_400Regular',
  semibold: 'BeVietnamPro_600SemiBold',
  bold: 'BeVietnamPro_700Bold',
} as const

export const sizes = { s: 13, m: 16, l: 18, xl: 24, xxl: 40 } as const
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24 } as const
export const radius = { control: 12, box: 16, pill: 999 } as const
export const touch = 48

export const useIsDark = () => useColorScheme() === 'dark'
export const useTheme = (): Palette => useIsDark() ? dark : light
