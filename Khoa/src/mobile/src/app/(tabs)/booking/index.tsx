// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Đặt vé: sơ đồ sân và danh sách khu có vé

import { router } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { formatPrice, useInventory, useStadium } from '@/core'
import { Card, Chip, Empty, ErrorNotice, Row, Screen, Skeleton } from '@/ui/screen'
import { StadiumMap } from '@/ui/stadium-map'
import { Txt } from '@/ui/text'
import { space, useTheme } from '@/ui/theme'

const tiers = [['', 'Tất cả'], ['1', 'Tầng 1'], ['2', 'Tầng 2'], ['3', 'Tầng 3']] as const
const openSection = (id: string) => router.push(`/section/${encodeURIComponent(id)}`)

export default function Booking() {
  const theme = useTheme()
  const stadium = useStadium()
  const inventory = useInventory()
  const [tier, setTier] = useState('')
  const [cheap, setCheap] = useState(true)
  const refresh = () => Promise.all([stadium.refresh(), inventory.refresh()])
  const error = stadium.error ?? inventory.error

  const offers = (stadium.data?.offers ?? []).flatMap(offer => {
    const section = inventory.data?.sections.find(item => item.section_id === offer.sectionId)
    return section && (!tier || offer.stadiumSection[0] === tier) ? [{ offer, section }] : []
  }).sort((a, b) => (a.offer.priceCents - b.offer.priceCents) * (cheap ? 1 : -1)
    || a.offer.stadiumSection.localeCompare(b.offer.stadiumSection, 'en', { numeric: true }))

  return <Screen onRefresh={refresh}>
    <ErrorNotice error={error} stale={Boolean(inventory.data)} onRetry={() => void refresh()} />
    {stadium.data ? <Card style={{ padding: space.m }}>
      <StadiumMap geometry={stadium.data.geometry} offers={stadium.data.offers} inventory={inventory.data} onSelect={openSection} />
    </Card> : !error && <Skeleton height={320} />}
    {stadium.data && inventory.data ? <Card title="Vé đang bán"
      action={<Chip icon="sort" title={cheap ? 'Giá thấp trước' : 'Giá cao trước'} onPress={() => setCheap(!cheap)} />}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {tiers.map(([value, title]) => <Chip key={title} title={title} selected={tier === value} onPress={() => setTier(value)} />)}
      </View>
      {offers.length === 0 ? <Empty title="Tầng này chưa mở bán">Chọn tầng khác để xem vé.</Empty>
        : <View style={{ marginBottom: -space.l }}>{offers.map(({ offer, section }, index) => <Row key={offer.id} first={index === 0}
          title={`Phân khu ${offer.stadiumSection}`}
          detail={section.capacity > 1 ? `Còn ${section.available}/${section.capacity} vé`
            : `Hàng ${offer.row}${offer.number == null ? '' : `, ghế ${offer.number}`}`}
          right={<View style={{ alignItems: 'flex-end' }}>
            <Txt weight="bold" digits>{formatPrice(offer.priceCents)}</Txt>
            <Txt size="s" color={section.available ? theme.muted : theme.danger}>{section.available ? 'Còn vé' : 'Hết vé'}</Txt>
          </View>}
          onPress={() => openSection(section.section_id)} />)}</View>}
    </Card> : !error && <Skeleton height={320} />}
  </Screen>
}
