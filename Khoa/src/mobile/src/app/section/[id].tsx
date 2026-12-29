// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Chi tiết một khu và nút giữ vé hoặc xếp hàng chờ

import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { formatPrice, useInventory, useMyTickets, useStadium, useTicketActions } from '@/core'
import { Button } from '@/ui/button'
import { Card, Empty, ErrorNotice, Screen, Skeleton } from '@/ui/screen'
import { LocationMap } from '@/ui/stadium-map'
import { Txt } from '@/ui/text'
import { buzz, Ticket } from '@/ui/ticket'
import { space, useTheme } from '@/ui/theme'

export default function SectionDetail() {
  const theme = useTheme()
  const { id } = useLocalSearchParams<{ id: string }>()
  const stadium = useStadium()
  const inventory = useInventory()
  const { tickets } = useMyTickets()
  const { pending, error, hold, joinWaitlist } = useTicketActions()
  const [taken, setTaken] = useState<number | null>(null)
  const refresh = () => Promise.all([stadium.refresh(), inventory.refresh()])
  const offer = stadium.data?.offers.find(item => item.sectionId === id)
  const section = inventory.data?.sections.find(item => item.section_id === id)
  const loadError = stadium.error ?? inventory.error
  const mine = tickets.find(ticket => ticket.hold.hold_id === taken)

  if (!section || !stadium.data) return <Screen onRefresh={refresh}>
    {loadError ? <ErrorNotice error={loadError} onRetry={() => void refresh()} />
      : inventory.data && stadium.data ? <Card><Empty title="Không có khu này">Quay lại sơ đồ và chọn khu khác.</Empty></Card>
      : <Skeleton height={320} />}
  </Screen>

  const zone = section.capacity > 1
  const full = section.available === 0

  async function take() {
    const result = await (full ? joinWaitlist(id) : hold(id))
    buzz(result !== null)
    if (result) setTaken(result.hold_id)
  }

  return <Screen onRefresh={refresh}>
    {mine ? <>
      <Txt size="l" weight="bold" accessibilityRole="header">
        {mine.hold.status === 'WAITING' ? 'Bạn đã vào hàng chờ' : mine.hold.status === 'HELD' ? 'Đã giữ vé cho bạn' : 'Vé của bạn'}
      </Txt>
      <Ticket ticket={mine} />
      <Button title="Chọn khu khác" kind="plain" onPress={() => router.back()} />
    </> : <Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', columnGap: space.l }}>
        <View style={{ flexShrink: 1 }}>
          <Txt size="xl" weight="bold" accessibilityRole="header">{offer ? `Phân khu ${offer.stadiumSection}` : `Khu ${id}`}</Txt>
          {offer && <Txt color={theme.muted}>
            {zone ? `Tầng ${offer.stadiumSection[0]}, vé theo khu` : `Hàng ${offer.row}${offer.number == null ? '' : `, ghế ${offer.number}`}`}
          </Txt>}
        </View>
        {offer && <Txt size="xl" weight="bold" digits>{formatPrice(offer.priceCents)}</Txt>}
      </View>
      <Txt weight="semibold" color={full ? theme.danger : theme.ink}>
        {full ? 'Khu này đã hết vé' : zone ? `Còn ${section.available} trên ${section.capacity} vé` : 'Còn vé'}
      </Txt>
      <ErrorNotice error={error} />
      <Button title={full ? 'Đăng ký chờ' : 'Giữ vé'} busy={pending} onPress={() => void take()} />
      <Txt size="s" color={theme.muted}>{full
        ? 'Có người hủy hoặc hết hạn thì vé được chuyển cho lượt chờ đến sớm nhất.'
        : 'Vé được giữ cho bạn 5 phút. Quá giờ mà chưa xác nhận, vé trở lại bán. Đây là vé mô phỏng, không cần thanh toán.'}</Txt>
    </Card>}
    <ErrorNotice error={loadError} stale onRetry={() => void refresh()} />
    {offer && <Card title="Vị trí trên sân"><LocationMap geometry={stadium.data.geometry} section={offer.stadiumSection} /></Card>}
  </Screen>
}
