// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Thông báo lượt chờ vừa được cấp vé

import { router } from 'expo-router'
import { useEffect } from 'react'
import { AccessibilityInfo, Pressable, View } from 'react-native'
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { sectionLabel, usePromotion, useStadium } from '@/core'
import { IconButton } from './button'
import { Icon } from './icon'
import { Txt } from './text'
import { buzz } from './ticket'
import { radius, space, useTheme } from './theme'

export function PromotionBanner() {
  const theme = useTheme()
  const { top } = useSafeAreaInsets()
  const { hold, dismiss } = usePromotion()
  const offers = useStadium().data?.offers ?? []
  const id = hold?.hold_id
  const place = hold ? sectionLabel(offers, hold.section_id) : ''
  useEffect(() => {
    if (id === undefined) return
    buzz(true)
    AccessibilityInfo.announceForAccessibility(`Đến lượt bạn rồi. ${place} đang giữ cho bạn.`)
    // Vé vẫn nằm ở Trang chủ và Vé của tôi nên thông báo tự ẩn được.
    const timer = setTimeout(dismiss, 10_000)
    return () => clearTimeout(timer)
  }, [id, dismiss])
  if (!hold) return null
  return <Animated.View entering={FadeInUp.duration(280)} exiting={FadeOutUp.duration(180)} accessibilityRole="alert"
    style={{ position: 'absolute', top: top + space.s, left: space.m, right: space.m, zIndex: 10 }}>
    <View style={{
      flexDirection: 'row', alignItems: 'center', maxWidth: 616, width: '100%', alignSelf: 'center', paddingRight: space.xs,
      borderRadius: radius.box, borderCurve: 'continuous', backgroundColor: theme.pitch, boxShadow: '0 6px 24px rgba(0, 0, 0, 0.28)',
    }}>
      <Pressable accessibilityRole="button" accessibilityHint="Mở vé để xác nhận" onPress={() => { dismiss(); router.push(`/ticket/${hold.hold_id}`) }}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.l, paddingRight: space.s }}>
        <Icon name="ticket" color={theme.primary} size={24} />
        <View style={{ flex: 1 }}>
          <Txt weight="bold" color={theme.onPitch}>Đến lượt bạn rồi</Txt>
          <Txt size="s" color={theme.pitchSoft}>{place} đang giữ cho bạn. Chạm để xác nhận.</Txt>
        </View>
      </Pressable>
      <IconButton plain name="close" label="Đóng thông báo" color={theme.pitchSoft} onPress={dismiss} />
    </View>
  </Animated.View>
}
