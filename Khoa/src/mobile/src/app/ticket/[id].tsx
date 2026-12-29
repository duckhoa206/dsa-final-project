// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Chi tiết một vé theo mã giữ vé

import { useLocalSearchParams } from 'expo-router'
import { useStadium, useTicket } from '@/core'
import { Card, Empty, ErrorNotice, Screen, Skeleton } from '@/ui/screen'
import { LocationMap } from '@/ui/stadium-map'
import { Ticket } from '@/ui/ticket'

export default function TicketDetail() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { ticket, missing, error, refresh } = useTicket(id)
  const stadium = useStadium().data
  const offer = stadium?.offers.find(item => item.sectionId === ticket?.hold.section_id)
  return <Screen onRefresh={refresh}>
    {ticket && <Ticket ticket={ticket} />}
    {missing ? <Card><Empty title={`Không có vé mang mã ${id}`}>Kiểm tra lại mã giữ vé rồi thử lần nữa.</Empty></Card>
      : error ? <ErrorNotice error={error} stale={Boolean(ticket)} onRetry={() => void refresh()} />
      : !ticket && <Skeleton height={168} />}
    {stadium && offer && <Card title="Vị trí trên sân"><LocationMap geometry={stadium.geometry} section={offer.stadiumSection} /></Card>}
  </Screen>
}
