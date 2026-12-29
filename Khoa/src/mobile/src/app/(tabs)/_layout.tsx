// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Bốn tab chính bằng thanh tab gốc của iOS

import { NativeTabs } from 'expo-router/native-tabs'
import { useMyTickets } from '@/core'
import { fonts, useTheme } from '@/ui/theme'

export default function TabsLayout() {
  const theme = useTheme()
  // Số vé còn phải xử lý, gồm vé đang đếm giờ và lượt đang chờ.
  const open = useMyTickets().tickets.filter(({ hold }) => hold.status === 'HELD' || hold.status === 'WAITING').length
  return <NativeTabs tintColor={theme.accent} badgeBackgroundColor={theme.accent} labelStyle={{ fontFamily: fonts.semibold }}>
    <NativeTabs.Trigger name="(home)">
      <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
      <NativeTabs.Trigger.Label>Trang chủ</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
    <NativeTabs.Trigger name="booking">
      <NativeTabs.Trigger.Icon sf={{ default: 'sportscourt', selected: 'sportscourt.fill' }} md="stadium" />
      <NativeTabs.Trigger.Label>Đặt vé</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
    <NativeTabs.Trigger name="tickets">
      <NativeTabs.Trigger.Icon sf={{ default: 'ticket', selected: 'ticket.fill' }} md="confirmation_number" />
      <NativeTabs.Trigger.Label>Vé của tôi</NativeTabs.Trigger.Label>
      {open > 0 && <NativeTabs.Trigger.Badge>{String(open)}</NativeTabs.Trigger.Badge>}
    </NativeTabs.Trigger>
    <NativeTabs.Trigger name="matches">
      <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
      <NativeTabs.Trigger.Label>Lịch đấu</NativeTabs.Trigger.Label>
    </NativeTabs.Trigger>
  </NativeTabs>
}
