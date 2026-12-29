// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Một tấm vé kèm nút xác nhận và hủy

import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useState } from 'react'
import { Platform, View } from 'react-native'
import { useInventory, useStadium, useTicketActions, type OwnedTicket } from '@/core'
import { Button, ConfirmButton } from './button'
import { ErrorNotice } from './screen'
import { TicketStub } from './ticket-stub'
import { Txt } from './text'
import { space, useTheme } from './theme'

const noOffers: never[] = []

export function buzz(ok: boolean) {
  if (Platform.OS === 'ios') void Haptics.notificationAsync(
    ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {})
}

export function Ticket({ ticket, link }: { ticket: OwnedTicket; link?: boolean }) {
  const theme = useTheme()
  const { hold, deadline, owned } = ticket
  const offers = useStadium().data?.offers ?? noOffers
  const inventory = useInventory().data
  const { pending, error, confirm, cancel } = useTicketActions()
  const [doing, setDoing] = useState<'confirm' | 'cancel' | null>(null)
  const open = hold.status === 'HELD' || hold.status === 'WAITING'

  async function run(kind: 'confirm' | 'cancel') {
    setDoing(kind)
    const result = await (kind === 'confirm' ? confirm(hold.hold_id) : cancel(hold.hold_id))
    setDoing(null)
    buzz(result !== null)
  }

  return <View style={{ gap: space.m }}>
    <TicketStub hold={hold} deadline={deadline} offers={offers} inventory={inventory} />
    {hold.status === 'WAITING' && <Txt size="s" color={theme.muted}>
      Bạn đang xếp hàng. Khi có vé trống, lượt đến trước được cấp vé trước.
    </Txt>}
    <ErrorNotice error={error} />
    {owned && open && <View style={{ gap: space.s }}>
      {hold.status === 'HELD' && <Button title="Xác nhận vé" busy={doing === 'confirm'} disabled={pending} onPress={() => void run('confirm')} />}
      <ConfirmButton key={`${hold.hold_id}-${hold.status}`} title={hold.status === 'WAITING' ? 'Rời hàng chờ' : 'Hủy giữ vé'}
        question={hold.status === 'WAITING' ? 'Bấm lần nữa để rời hàng chờ' : 'Bấm lần nữa để hủy vé'}
        busy={doing === 'cancel'} disabled={pending} onConfirm={() => void run('cancel')} />
    </View>}
    {!owned && open && <Txt size="s" color={theme.muted}>Vé này được giữ ở thiết bị khác nên ở đây chỉ xem được.</Txt>}
    {link && <Button title="Xem vị trí trên sân" kind="plain" compact onPress={() => router.push(`/ticket/${hold.hold_id}`)} />}
  </View>
}
