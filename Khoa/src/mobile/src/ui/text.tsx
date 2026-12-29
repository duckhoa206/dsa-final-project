// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Chữ theo năm cỡ chung

import { Text, type TextProps } from 'react-native'
import { fonts, sizes, useTheme } from './theme'

type Props = TextProps & {
  size?: keyof typeof sizes
  weight?: keyof typeof fonts
  color?: string
  // Chữ số cùng bề rộng để đồng hồ không giật.
  digits?: boolean
  center?: boolean
}

export function Txt({ size = 'm', weight = 'regular', color, digits, center, style, ...props }: Props) {
  const theme = useTheme()
  const fontSize = sizes[size]
  return <Text
    // Chữ đã lớn sẵn thì chỉ phóng thêm một chút, để cỡ chữ hệ thống lớn không đẩy vỡ khung.
    maxFontSizeMultiplier={fontSize >= sizes.xl ? 1.25 : 1.6}
    style={[{
      color: color ?? theme.ink,
      fontFamily: fonts[weight],
      fontSize,
      lineHeight: Math.round(fontSize * (fontSize >= sizes.xl ? 1.25 : 1.45)),
    }, digits && { fontVariant: ['tabular-nums'] }, center && { textAlign: 'center' }, style]}
    {...props} />
}
