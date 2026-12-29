// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Tấm vé có khía và đường xé, điểm nhấn của app

import { useState, type ReactNode } from 'react'
import { View } from 'react-native'
import Animated, { cubicBezier, FadeInDown, useReducedMotion } from 'react-native-reanimated'
import Svg, { Line, Path } from 'react-native-svg'
import { formatPrice, statusLabels, useCountdown, type Hold, type Inventory, type SeatOffer } from '@/core'
import { Txt } from './text'
import { space, useTheme } from './theme'

const notch = 9
const corner = 16
const stubWidth = 112

// Nửa trái và nửa phải của tấm vé, mỗi nửa bị khoét góc phần tư ở chỗ xé.
const bodyPath = (width: number, height: number) =>
  `M${corner} .5H${width - notch}A${notch} ${notch} 0 0 0 ${width} ${notch}V${height - notch}` +
  `A${notch} ${notch} 0 0 0 ${width - notch} ${height - 0.5}H${corner}A${corner - 0.5} ${corner - 0.5} 0 0 1 .5 ${height - corner}` +
  `V${corner}A${corner - 0.5} ${corner - 0.5} 0 0 1 ${corner} .5Z`
const stubPath = (width: number, height: number) =>
  `M${notch} .5H${width - corner}A${corner - 0.5} ${corner - 0.5} 0 0 1 ${width - 0.5} ${corner}V${height - corner}` +
  `A${corner - 0.5} ${corner - 0.5} 0 0 1 ${width - corner} ${height - 0.5}H${notch}A${notch} ${notch} 0 0 0 0 ${height - notch}` +
  `V${notch}A${notch} ${notch} 0 0 0 ${notch} .5Z`

const tear = {
  '0%': { transform: [{ translateX: 0 }, { rotate: '0deg' }] },
  '45%': { transform: [{ translateX: 6 }, { rotate: '2deg' }] },
  '100%': { transform: [{ translateX: 0 }, { rotate: '0deg' }] },
}

const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

function Countdown({ deadline, color }: { deadline: number | null; color: string }) {
  const left = useCountdown(deadline)
  if (left === null) return null
  return <Txt size="xl" weight="bold" digits color={color} accessibilityLabel={`Còn ${Math.floor(left / 60)} phút ${left % 60} giây`}
    accessibilityRole="timer">{clock(left)}</Txt>
}

function Fact({ label, value, big }: { label: string; value: string | number; big?: boolean }) {
  const theme = useTheme()
  return <View accessible accessibilityLabel={`${label} ${value}`}>
    <Txt size="s" color={theme.muted}>{label}</Txt>
    <Txt size={big ? 'xxl' : 'xl'} weight="bold">{value}</Txt>
  </View>
}

export function TicketStub({ hold, deadline, offers, inventory, footer }: {
  hold: Hold; deadline: number | null; offers: readonly SeatOffer[]; inventory: Inventory | null; footer?: ReactNode
}) {
  const theme = useTheme()
  const reduced = useReducedMotion()
  // Cuống chỉ bung khi vừa xác nhận, không lặp lại mỗi lần mở danh sách.
  const [firstStatus] = useState(hold.status)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const offer = offers.find(item => item.sectionId === hold.section_id)
  // Khu bán nhiều vé không có ghế cụ thể. Lượt chờ chưa được cấp ghế.
  const single = inventory?.sections.some(item => item.section_id === hold.section_id && item.capacity === 1)
  const seated = single && hold.expires_at !== null
  const closed = hold.status === 'CANCELLED' || hold.status === 'EXPIRED'
  const look = hold.status === 'HELD' ? { fill: theme.primary, ink: theme.onPrimary }
    : hold.status === 'CONFIRMED' ? { fill: theme.pitch, ink: theme.onPitch }
    : { fill: theme.soft, ink: theme.ink }
  const bodyWidth = Math.max(0, box.width - stubWidth)

  return <Animated.View entering={reduced ? undefined : FadeInDown.duration(280)} testID={`ticket-${hold.hold_id}`}>
    <View onLayout={({ nativeEvent: { layout } }) => setBox({ width: layout.width, height: layout.height })}
      style={{ flexDirection: 'row', minHeight: 168 }}>
      {box.width > 0 && <Svg style={{ position: 'absolute' }} width={bodyWidth} height={box.height}>
        <Path d={bodyPath(bodyWidth, box.height)} fill={theme.card} stroke={theme.line} />
      </Svg>}
      <View style={{ flex: 1, minWidth: 0, paddingVertical: space.l, paddingHorizontal: 14, gap: space.s, justifyContent: 'center' }}>
        <Txt size="s" weight="semibold" color={closed ? theme.muted : theme.ink}>Chung kết World Cup 2026</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', columnGap: space.m, opacity: closed ? 0.6 : 1 }}>
          <Fact big label={offer ? 'Phân khu' : 'Khu'} value={offer?.stadiumSection ?? hold.section_id} />
          {seated && offer && <View style={{ flexDirection: 'row', gap: space.m }}>
            <Fact label="Hàng" value={offer.row} />
            {offer.number != null && <Fact label="Ghế" value={offer.number} />}
          </View>}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: space.m }}>
          {offer && <Txt weight="bold">{formatPrice(offer.priceCents)}</Txt>}
          <Txt size="s" color={theme.muted}>Vé mô phỏng</Txt>
        </View>
      </View>
      <Animated.View key={hold.status} style={[{ width: stubWidth }, !reduced && hold.status === 'CONFIRMED' && firstStatus !== 'CONFIRMED' && {
        animationName: tear, animationDuration: 550, animationTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
      }]}>
        {box.width > 0 && <Svg style={{ position: 'absolute' }} width={stubWidth} height={box.height}>
          <Path d={stubPath(stubWidth, box.height)} fill={look.fill} />
          <Line x1="1" x2="1" y1={notch + 5} y2={box.height - notch - 5} stroke={look.ink} strokeOpacity={0.4}
            strokeWidth="2" strokeDasharray="5 5" />
        </Svg>}
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: space.m, paddingHorizontal: space.s }}>
          <Txt size="s" weight="semibold" color={look.ink} center>Mã giữ vé</Txt>
          <Txt size="l" weight="bold" digits color={look.ink} center selectable>{hold.hold_id}</Txt>
          {hold.status === 'HELD' && <Countdown deadline={deadline} color={look.ink} />}
          <Txt size="s" weight="bold" color={look.ink} center>{statusLabels[hold.status] ?? hold.status}</Txt>
        </View>
      </Animated.View>
    </View>
    {footer}
  </Animated.View>
}
