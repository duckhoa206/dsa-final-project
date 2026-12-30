// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Khung báo kết quả sau khi xác nhận, hủy hoặc hết hạn vé

import { router } from 'expo-router'
import { useEffect } from 'react'
import { Modal, View } from 'react-native'
import { formatPrice, sectionLabel, useInventory, useOutcomes, useStadium, type Outcome } from '@/core'
import { Button } from './button'
import { Icon, type IconName } from './icon'
import { Txt } from './text'
import { buzz } from './ticket'
import { space, useTheme } from './theme'

function describe({ hold, promoted, waited }: Outcome): { icon: IconName; title: string; text: string } {
  if (hold.status === 'CONFIRMED') return {
    icon: 'check', title: 'Xác nhận vé thành công', text: 'Vé này là của bạn. Giữ lại mã để tra cứu khi cần.',
  }
  if (hold.status === 'EXPIRED') return {
    icon: 'expired', title: 'Lượt giữ vé đã hết hạn', text: 'Quá thời gian giữ mà chưa xác nhận nên vé đã được nhả ra.',
  }
  if (waited) return { icon: 'close', title: 'Bạn đã rời hàng chờ', text: 'Lượt này không còn được xếp để nhận vé.' }
  return {
    icon: 'close', title: 'Hủy lượt giữ thành công',
    text: promoted ? `Vé đã chuyển cho người chờ đầu tiên, mã ${promoted}.` : 'Vé đã được trả lại để người khác đặt.',
  }
}

export function OutcomeDialog() {
  const theme = useTheme()
  const { outcomes, dismiss } = useOutcomes()
  const inventory = useInventory().data
  const offers = useStadium().data?.offers ?? []
  const outcome = outcomes[0]
  const expired = outcome?.hold.status === 'EXPIRED' ? outcome.hold.hold_id : null
  // Xác nhận và hủy đã rung ngay lúc bấm.
  useEffect(() => { if (expired !== null) buzz(false) }, [expired])
  if (!outcome) return null

  const { hold } = outcome
  const { icon, title, text } = describe(outcome)
  const offer = offers.find(item => item.sectionId === hold.section_id)
  const single = inventory?.sections.some(item => item.section_id === hold.section_id && item.capacity === 1)
  const seat = offer && single && hold.expires_at !== null
    ? `, hàng ${offer.row}${offer.number == null ? '' : `, ghế ${offer.number}`}` : ''
  const facts = [['Mã giữ vé', String(hold.hold_id)], ['Vị trí', sectionLabel(offers, hold.section_id) + seat],
    ...(offer ? [['Giá vé', formatPrice(offer.priceCents)]] : [])]
  const look = hold.status === 'CONFIRMED' ? { fill: theme.sold, ink: theme.onPitch }
    : hold.status === 'EXPIRED' ? { fill: theme.accentSoft, ink: theme.accent } : { fill: theme.alert, ink: theme.onPitch }

  return <Modal visible transparent animationType="fade" onRequestClose={dismiss}>
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, backgroundColor: 'rgba(0, 0, 0, 0.5)' }}>
      <View key={`${hold.hold_id}-${hold.status}`} accessibilityViewIsModal testID="outcome" style={{
        width: '100%', maxWidth: 380, padding: space.xl, gap: space.l, borderRadius: 24, borderCurve: 'continuous',
        borderWidth: 1, borderColor: theme.line, backgroundColor: theme.card,
      }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: look.fill }}>
          <Icon name={icon} size={32} color={look.ink} />
        </View>
        <View style={{ gap: space.s }}>
          <Txt size="xl" weight="bold" center accessibilityRole="header">{title}</Txt>
          <Txt center color={theme.muted}>{text}</Txt>
        </View>
        <View>
          {facts.map(([label, value]) => <View key={label} accessible accessibilityLabel={`${label}: ${value}`} style={{
            flexDirection: 'row', justifyContent: 'space-between', gap: space.l, paddingVertical: 10, borderTopWidth: 1, borderColor: theme.line,
          }}>
            <Txt color={theme.muted} style={{ flexShrink: 0 }}>{label}</Txt>
            <Txt weight="semibold" style={{ flexShrink: 1, textAlign: 'right' }}>{value}</Txt>
          </View>)}
        </View>
        <View style={{ gap: space.s }}>
          <Button title={outcomes.length > 1 ? `Xem tiếp (còn ${outcomes.length - 1})` : 'Đã hiểu'} onPress={dismiss} />
          {hold.status !== 'CONFIRMED' && <Button title="Chọn vé khác" kind="secondary" onPress={() => { dismiss(); router.navigate('/booking') }} />}
        </View>
      </View>
    </View>
  </Modal>
}
