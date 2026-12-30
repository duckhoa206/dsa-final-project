// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Thanh tab khi mở app bằng trình duyệt, thay cho thanh tab gốc của iOS

import { Tabs } from 'expo-router/js-tabs'
import { SymbolView, type SymbolViewProps } from 'expo-symbols'
import { useMyTickets } from '@/core'
import { fonts, useTheme } from '@/ui/theme'

type Symbol = NonNullable<Exclude<SymbolViewProps['name'], string>['web']>
const tabs: { name: string; title: string; icon: Symbol }[] = [
  { name: '(home)', title: 'Trang chủ', icon: 'home' },
  { name: 'booking', title: 'Đặt vé', icon: 'stadium' },
  { name: 'tickets', title: 'Vé của tôi', icon: 'confirmation_number' },
  { name: 'matches', title: 'Lịch đấu', icon: 'calendar_month' },
]

export default function TabsLayout() {
  const theme = useTheme()
  const open = useMyTickets().tickets.filter(({ hold }) => hold.status === 'HELD' || hold.status === 'WAITING').length
  return <Tabs screenOptions={{
    headerShown: false, tabBarActiveTintColor: theme.accent, tabBarInactiveTintColor: theme.muted,
    tabBarStyle: { height: 76, paddingTop: 4, paddingBottom: 12, backgroundColor: theme.card, borderTopColor: theme.line }, tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11, lineHeight: 16 },
  }}>
    {tabs.map(tab => <Tabs.Screen key={tab.name} name={tab.name} options={{
      title: tab.title, tabBarBadge: tab.name === 'tickets' && open ? open : undefined,
      tabBarIcon: ({ color, size }) => <SymbolView name={{ web: tab.icon }} size={size} tintColor={color} />,
    }} />)}
  </Tabs>
}
