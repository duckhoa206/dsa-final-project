// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Vé của tôi: vé trên máy này và ô tra mã

import { router } from 'expo-router'
import { useState } from 'react'
import { TextInput, View } from 'react-native'
import { useMyTickets } from '@/core'
import { Button } from '@/ui/button'
import { Card, Empty, ErrorNotice, Screen, Skeleton } from '@/ui/screen'
import { Txt } from '@/ui/text'
import { Ticket } from '@/ui/ticket'
import { fonts, radius, sizes, space, touch, useTheme } from '@/ui/theme'

function Lookup() {
  const theme = useTheme()
  const [code, setCode] = useState('')
  const [invalid, setInvalid] = useState(false)
  function open() {
    const id = code.trim().replace(/^0+/, '')
    if (!/^[1-9]\d{0,14}$/.test(id)) return setInvalid(true)
    setCode('')
    router.push(`/ticket/${id}`)
  }
  return <Card title="Tra mã vé">
    <View style={{ flexDirection: 'row', gap: space.s }}>
      <TextInput value={code} onChangeText={text => { setCode(text); setInvalid(false) }} onSubmitEditing={open}
        accessibilityLabel="Mã giữ vé" placeholder="Ví dụ 12" placeholderTextColor={theme.muted}
        keyboardType="number-pad" returnKeyType="search" maxLength={15} selectionColor={theme.accent}
        style={{
          flex: 1, minWidth: 0, minHeight: touch, paddingHorizontal: space.m, borderWidth: 1, borderRadius: radius.control, borderCurve: 'continuous',
          borderColor: invalid ? theme.danger : theme.input, backgroundColor: theme.background, color: theme.ink,
          fontFamily: fonts.regular, fontSize: sizes.m,
        }} />
      <Button title="Xem vé" onPress={open} />
    </View>
    {invalid && <Txt size="s" color={theme.danger} accessibilityRole="alert">Mã giữ vé là số nguyên dương.</Txt>}
  </Card>
}

export default function Tickets() {
  const { tickets, ready, error, refresh } = useMyTickets()
  return <Screen onRefresh={refresh}>
    <ErrorNotice error={error} stale={tickets.length > 0} onRetry={() => void refresh()} />
    {!ready ? <Skeleton height={168} /> : tickets.length === 0 ? <Card>
      <Empty title="Bạn chưa giữ vé nào">Chọn một khu trên sơ đồ để giữ vé trong 5 phút.</Empty>
      <Button title="Chọn chỗ ngồi" icon="ticket" onPress={() => router.navigate('/booking')} />
    </Card> : tickets.map(ticket => <Ticket key={ticket.hold.hold_id} ticket={ticket} link />)}
    <Lookup />
  </Screen>
}
