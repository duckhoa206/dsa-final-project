// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Trang chủ: trận chung kết, vé đang giữ và tình hình vé

import { router, Stack } from 'expo-router'
import { View } from 'react-native'
import { sectionLabel, statusLabels, useMatches, useMyTickets, useNotices, useOverview, useStadium } from '@/core'
import { Button, IconButton } from '@/ui/button'
import { Card, Empty, ErrorNotice, Row, Screen, Skeleton } from '@/ui/screen'
import { Txt } from '@/ui/text'
import { Ticket } from '@/ui/ticket'
import { radius, space, useTheme } from '@/ui/theme'

function FinalMatch() {
  const theme = useTheme()
  const match = useMatches().data?.find(item => item.stage === 'Chung kết')
  return <View style={{ padding: 20, gap: space.l, borderRadius: radius.box, borderCurve: 'continuous', backgroundColor: theme.pitch }}>
    <View style={{ gap: space.xs }}>
      <Txt size="s" weight="semibold" color={theme.pitchSoft}>Chung kết World Cup 2026</Txt>
      <Txt size="xl" weight="bold" color={theme.onPitch} accessibilityRole="header">
        {match ? `${match.home} – ${match.away}` : 'Sân MetLife'}
      </Txt>
      <Txt size="s" color={theme.pitchSoft}>Sân MetLife, 19/07/2026</Txt>
    </View>
    <Button title="Chọn chỗ ngồi" icon="ticket" onPress={() => router.navigate('/booking')} />
  </View>
}

function Totals({ onRetry }: { onRetry: () => void }) {
  const theme = useTheme()
  const { data, error } = useOverview()
  if (!data) return <Card title="Tình hình vé">
    {error ? <ErrorNotice error={error} onRetry={onRetry} /> : <Skeleton height={112} />}
  </Card>
  const { totals } = data.overview
  const parts = [
    { label: 'Còn vé', count: totals.available, color: theme.map.open, line: theme.map.openLine },
    { label: 'Đang giữ', count: totals.held, color: theme.primary, line: theme.primary },
    { label: 'Đã xác nhận', count: totals.confirmed, color: theme.sold, line: theme.sold },
  ]
  return <Card title="Tình hình vé">
    <ErrorNotice error={error} stale onRetry={onRetry} />
    <View accessible accessibilityLabel={`Còn ${totals.available} trên ${totals.capacity} vé`} style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.s }}>
      <Txt size="xxl" weight="bold" digits>{totals.available}</Txt>
      <Txt color={theme.muted} style={{ flex: 1 }}>trên {totals.capacity} vé còn trống</Txt>
    </View>
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={{ flexDirection: 'row', gap: 2, height: 12 }}>
      {parts.map(part => part.count > 0 && <View key={part.label}
        style={{ flex: part.count, backgroundColor: part.color, borderRadius: 3 }} />)}
    </View>
    <View style={{ gap: space.s }}>
      {parts.map(part => <View key={part.label} style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <View style={{ width: 12, height: 12, borderRadius: 3, borderWidth: 1, backgroundColor: part.color, borderColor: part.line }} />
        <Txt style={{ flex: 1 }}>{part.label}</Txt><Txt weight="semibold" digits>{part.count}</Txt>
      </View>)}
      <View style={{ flexDirection: 'row', gap: space.s, paddingTop: space.s, borderTopWidth: 1, borderColor: theme.line }}>
        <Txt style={{ flex: 1 }}>Lượt đang chờ</Txt><Txt weight="semibold" digits>{totals.waiting}</Txt>
      </View>
    </View>
  </Card>
}

export default function Home() {
  const theme = useTheme()
  const { tickets, error, refresh } = useMyTickets()
  const { unread } = useNotices()
  const overview = useOverview()
  const matches = useMatches()
  // Lần mở đầu mất mạng thì tên hai đội cũng phải được tải lại cùng số vé.
  const reload = () => Promise.all([refresh(), overview.refresh(), matches.refresh()])
  const offers = useStadium().data?.offers ?? []
  const active = tickets.filter(({ hold }) => hold.status === 'HELD' || hold.status === 'WAITING')
  const urgent = active.find(({ hold }) => hold.status === 'HELD') ?? active[0]
  const recent = overview.data?.overview.recent.slice(0, 5) ?? []

  return <>
    <Screen onRefresh={reload}>
      <FinalMatch />
      {urgent && <View style={{ gap: space.m }}>
        <Txt size="l" weight="bold" accessibilityRole="header">{urgent.hold.status === 'HELD' ? 'Vé đang chờ bạn xác nhận' : 'Lượt đang xếp hàng'}</Txt>
        <Ticket key={urgent.hold.hold_id} ticket={urgent} />
        {active.length > 1 && <Button title={`Xem cả ${active.length} vé đang mở`} kind="plain" compact onPress={() => router.navigate('/tickets')} />}
        {!overview.error && <ErrorNotice error={error} />}
      </View>}
      <Totals onRetry={() => void reload()} />
      {overview.data && <Card title="Hoạt động gần đây">
        {recent.length === 0 ? <Empty title="Chưa có lượt giữ vé nào">Lượt giữ đầu tiên sẽ hiện ở đây.</Empty>
          : <View style={{ marginVertical: -space.s }}>{recent.map((item, index) => <Row key={item.hold_id} first={index === 0}
            title={sectionLabel(offers, item.section_id)} detail={`Mã giữ vé ${item.hold_id}`}
            label={`${sectionLabel(offers, item.section_id)}, mã ${item.hold_id}, ${statusLabels[item.status] ?? item.status}`}
            right={<Txt size="s" color={theme.muted}>{statusLabels[item.status] ?? item.status}</Txt>}
            onPress={() => router.push(`/ticket/${item.hold_id}`)} />)}</View>}
      </Card>}
    </Screen>
    <Stack.Screen options={{ headerRight: () => <View style={{ flexDirection: 'row' }}>
      <IconButton plain name="bell" dot={unread} label={unread ? 'Thông báo, có thông báo mới' : 'Thông báo'} color={theme.accent} onPress={() => router.push('/notifications')} />
      <IconButton plain name="settings" label="Cài đặt" color={theme.accent} onPress={() => router.push('/settings')} />
    </View> }} />
  </>
}
