// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Khung màn hình cuộn, thẻ, dòng báo lỗi và khung chờ

import { useState, type ReactNode } from 'react'
import { Pressable, RefreshControl, ScrollView, View, type StyleProp, type ViewStyle } from 'react-native'
import type { CoreError } from '@/core'
import { Button } from './button'
import { Icon } from './icon'
import { Txt } from './text'
import { radius, space, useTheme } from './theme'

export const content = { padding: space.l, gap: space.l, width: '100%', maxWidth: 640, alignSelf: 'center' } as const

// Chừa chỗ cuối trang để bong bóng trợ lý không che nút cuối cùng.
const bubbleSpace = 88

// ScrollView phải là phần tử ngoài cùng để iOS tự chừa tiêu đề lớn và thanh tab.
export function Screen({ children, onRefresh, style }: {
  children: ReactNode; onRefresh?: () => Promise<unknown>; style?: StyleProp<ViewStyle>
}) {
  const theme = useTheme()
  const [refreshing, setRefreshing] = useState(false)
  async function refresh() {
    setRefreshing(true)
    try { await onRefresh!() } finally { setRefreshing(false) }
  }
  return <ScrollView style={{ flex: 1, backgroundColor: theme.background }} contentContainerStyle={[content, { paddingBottom: bubbleSpace }, style]}
    contentInsetAdjustmentBehavior="automatic" automaticallyAdjustKeyboardInsets
    keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
    refreshControl={onRefresh && <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={theme.muted} />}>
    {children}
  </ScrollView>
}

export function Card({ title, action, children, style }: {
  title?: string; action?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle>
}) {
  const theme = useTheme()
  return <View style={[{
    padding: space.l, gap: space.m, backgroundColor: theme.card, borderColor: theme.line, borderWidth: 1,
    borderRadius: radius.box, borderCurve: 'continuous',
  }, style]}>
    {title && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.m }}>
      <Txt size="l" weight="bold" accessibilityRole="header" style={{ flexShrink: 1 }}>{title}</Txt>{action}
    </View>}
    {children}
  </View>
}

export function ErrorNotice({ error, stale, onRetry }: {
  error: CoreError | null; stale?: boolean; onRetry?: () => void
}) {
  const theme = useTheme()
  if (!error) return null
  return <View accessibilityRole="alert" style={{
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.m, padding: space.m,
    borderRadius: radius.control, borderCurve: 'continuous', backgroundColor: theme.dangerSoft,
  }}>
    <Icon name="warning" color={theme.danger} />
    <Txt selectable color={theme.danger} style={{ flex: 1, minWidth: 160 }}>
      {error.message}{stale ? ' Số liệu bên dưới chưa được cập nhật.' : ''}
    </Txt>
    {onRetry && <Button title="Thử lại" kind="secondary" compact onPress={onRetry} />}
  </View>
}

export function Skeleton({ height }: { height: number }) {
  const theme = useTheme()
  return <View accessibilityLabel="Đang tải" style={{ height, borderRadius: radius.box, backgroundColor: theme.soft }} />
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  const theme = useTheme()
  return <View style={{ gap: space.s, paddingVertical: space.s }}>
    <Txt weight="semibold">{title}</Txt>
    {typeof children === 'string' ? <Txt color={theme.muted}>{children}</Txt> : children}
  </View>
}

// Dòng bấm được trong danh sách, đổi nền khi chạm thay vì co lại.
export function Row({ title, detail, left, right, onPress, label, first }: {
  title: string; detail?: ReactNode; left?: ReactNode; right?: ReactNode; onPress: () => void; label?: string; first?: boolean
}) {
  const theme = useTheme()
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({
    flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: 60, paddingVertical: space.m,
    marginHorizontal: -space.l, paddingHorizontal: space.l,
    borderTopWidth: first ? 0 : 1, borderColor: theme.line, backgroundColor: pressed ? theme.soft : 'transparent',
  })}>
    {left}
    <View style={{ flex: 1, gap: 2 }}>
      <Txt weight="semibold">{title}</Txt>
      {typeof detail === 'string' ? <Txt size="s" color={theme.muted}>{detail}</Txt> : detail}
    </View>
    {right}
    <Icon name="next" size={14} color={theme.muted} />
  </Pressable>
}

export function Chip({ title, selected, onPress, icon }: {
  title: string; selected?: boolean; onPress: () => void; icon?: 'sort'
}) {
  const theme = useTheme()
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} hitSlop={4} onPress={onPress}
    style={({ pressed }) => ({
      minHeight: 40, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.7 : 1,
      borderRadius: radius.pill, borderWidth: 1, borderColor: selected ? theme.accent : theme.line,
      backgroundColor: selected ? theme.accentSoft : theme.card,
    })}>
    {icon && <Icon name={icon} size={14} color={theme.muted} />}
    <Txt size="s" weight="semibold" color={selected ? theme.accent : theme.ink}>{title}</Txt>
  </Pressable>
}
