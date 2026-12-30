// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Nút bấm, nút biểu tượng và nút phải bấm hai lần

import { useEffect, useState } from 'react'
import { AccessibilityInfo, ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { cubicBezier, useReducedMotion } from 'react-native-reanimated'
import { Icon, type IconName } from './icon'
import { Txt } from './text'
import { radius, space, touch, useTheme } from './theme'

type Kind = 'primary' | 'secondary' | 'danger' | 'plain'
type ButtonProps = {
  title: string
  onPress: () => void
  kind?: Kind
  icon?: IconName
  busy?: boolean
  disabled?: boolean
  compact?: boolean
  hint?: string
  style?: StyleProp<ViewStyle>
}

// Chạm đúp là một lần bấm. Nếu không chặn, lần chạm thứ hai rơi vào nút vừa hiện ra ở cùng chỗ,
// ví dụ "Giữ vé" đổi thành "Đăng ký chờ" hoặc "Xác nhận vé".
const doubleTap = 500
let lastPress = -doubleTap

export function acceptPress() {
  const now = performance.now()
  if (now - lastPress < doubleTap) return false
  lastPress = now
  return true
}

const easeOut = cubicBezier(0.23, 1, 0.32, 1)

export function Button({ title, onPress, kind = 'primary', icon, busy, disabled, compact, hint, style }: ButtonProps) {
  const theme = useTheme()
  const [pressed, setPressed] = useState(false)
  const reduced = useReducedMotion()
  const off = disabled || busy
  const look = {
    primary: { fill: theme.primary, ink: theme.onPrimary, line: theme.primary },
    secondary: { fill: theme.card, ink: theme.ink, line: theme.line },
    danger: { fill: theme.dangerSoft, ink: theme.danger, line: theme.dangerSoft },
    plain: { fill: 'transparent', ink: theme.accent, line: 'transparent' },
  }[kind]
  return <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityHint={hint}
    accessibilityState={{ disabled: off, busy }} disabled={off} onPress={() => { if (acceptPress()) onPress() }}
    onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)}
    pressRetentionOffset={16} hitSlop={compact ? 4 : 0} style={style}>
    <Animated.View style={{
      minHeight: compact ? 40 : touch, paddingHorizontal: compact ? space.m : space.l, paddingVertical: space.s,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s,
      borderRadius: radius.control, borderCurve: 'continuous', borderWidth: 1,
      backgroundColor: look.fill, borderColor: look.line, opacity: disabled && !busy ? 0.5 : reduced && pressed ? 0.7 : 1,
      transform: [{ scale: pressed && !reduced ? 0.97 : 1 }],
      transitionProperty: 'transform', transitionDuration: 120, transitionTimingFunction: easeOut,
    }}>
      {busy ? <ActivityIndicator color={look.ink} /> : icon ? <Icon name={icon} size={18} color={look.ink} /> : null}
      <Txt weight="semibold" size={compact ? 's' : 'm'} color={look.ink} center style={{ flexShrink: 1 }}>{title}</Txt>
    </Animated.View>
  </Pressable>
}

export function IconButton({ name, label, onPress, disabled, color, plain, dot }: {
  name: IconName; label: string; onPress: () => void; disabled?: boolean; color?: string; plain?: boolean; dot?: boolean
}) {
  const theme = useTheme()
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress} style={({ pressed }) => ({
      width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.35 : pressed ? 0.6 : 1,
      ...(plain ? null : { borderRadius: radius.control, borderCurve: 'continuous' as const, borderWidth: 1,
        backgroundColor: theme.card, borderColor: theme.line }),
    })}>
    <Icon name={name} color={color} />
    {dot && <View style={{ position: 'absolute', top: 9, right: 9, width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: theme.background, backgroundColor: theme.alert }} />}
  </Pressable>
}

// Hủy vé không hoàn tác được nên phải bấm lần hai trong bốn giây.
// Nơi gọi phải đặt key theo vé và trạng thái, để lần bấm hai không rơi sang vé khác.
export function ConfirmButton({ title, question, onConfirm, busy, disabled }: {
  title: string; question: string; onConfirm: () => void; busy?: boolean; disabled?: boolean
}) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])
  return <Button title={armed ? question : title} kind={armed ? 'danger' : 'secondary'} busy={busy} disabled={disabled}
    onPress={() => {
      setArmed(!armed)
      if (armed) onConfirm()
      else AccessibilityInfo.announceForAccessibility(question)
    }} />
}
