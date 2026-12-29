// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Sơ đồ sân MetLife, chụm để phóng to và chạm để chọn khu

import { memo, useMemo, useState } from 'react'
import { View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated'
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'
import type { Inventory, SeatOffer, StadiumGeometry } from '@/core'
import { acceptPress, IconButton } from './button'
import { Txt } from './text'
import { fonts, radius, space, useTheme } from './theme'

const maxZoom = 4
// Vẽ sẵn lớn hơn khung rồi thu lại, để khi phóng to nét vẫn rõ mà không vẽ lại từng khung hình.
const oversample = 2
// Khu trên màn hình nhỏ hơn đầu ngón tay nên chọn khu có vé gần chỗ chạm nhất.
const reach = 26

function Pitch({ width, height }: { width: number; height: number }) {
  return <G transform={`translate(${width / 2 - 57.75} ${height / 2 - 37.4}) scale(1.1)`}>
    <Rect x="-4" y="-4" width="113" height="76" rx="3" fill="#2b6a3f" />
    <Rect width="105" height="68" fill="#3c8f55" />
    {[1, 3, 5, 7].map(index => <Rect key={index} x={index * 105 / 9} width={105 / 9} height="68" fill="#469a5f" />)}
    <G fill="none" stroke="#ffffff" strokeOpacity={0.85} strokeWidth=".7">
      <Path d="M1 1H104V67H1Z M52.5 1V67" />
      <Circle cx="52.5" cy="34" r="9.15" />
      <Path d="M1 13.85H17.5V54.15H1 M104 13.85H87.5V54.15H104 M1 24.85H6.5V43.15H1 M104 24.85H98.5V43.15H104" />
    </G>
  </G>
}

type MapSection = StadiumGeometry['sections'][number]

// Từng khu nhớ riêng, một khu hết vé không kéo theo vẽ lại 145 khu còn lại.
const Area = memo(function Area({ section, level }: { section: MapSection; level: 0 | 1 | 2 }) {
  const { map } = useTheme()
  const tiers: Record<string, string> = { 1: map.tier1, 2: map.tier2, 3: map.tier3 }
  return <Path d={section.outline} strokeLinejoin="round"
    fill={level === 2 ? map.selected : level === 1 ? map.open : tiers[section.number[0]!] ?? map.tier3}
    stroke={level === 2 ? map.selectedLine : level === 1 ? map.openLine : map.line}
    strokeWidth={level === 2 ? 2 : level === 1 ? 1.2 : 0.6} />
})

const Label = memo(function Label({ section, level }: { section: MapSection; level: 0 | 1 | 2 }) {
  const { map } = useTheme()
  const size = level ? 9 : 5.5
  return <SvgText x={section.x} y={section.y + size * 0.36} textAnchor="middle" fill={map.text}
    fillOpacity={level ? 1 : 0.65} fontFamily={level ? fonts.bold : fonts.regular} fontSize={size}
    transform={section.verticalLabel ? `rotate(-90 ${section.x} ${section.y})` : undefined}>{section.number}</SvgText>
})

const Drawing = memo(function Drawing({ geometry, open, marked, width }: {
  geometry: StadiumGeometry; open: ReadonlySet<string>; marked?: string; width: number
}) {
  const { map } = useTheme()
  // Khu nổi bật vẽ sau cùng để viền không bị khu bên cạnh che.
  const rank = (number: string) => number === marked ? 2 : open.has(number) ? 1 : 0
  const ordered = [...geometry.sections].sort((a, b) => rank(a.number) - rank(b.number))
  return <Svg width={width} height={width * geometry.height / geometry.width}
    viewBox={`0 0 ${geometry.width} ${geometry.height}`}>
    <Rect width={geometry.width} height={geometry.height} fill={map.floor} />
    <Pitch width={geometry.width} height={geometry.height} />
    {ordered.map(section => <Area key={section.number} section={section} level={rank(section.number)} />)}
    {ordered.map(section => <Label key={section.number} section={section} level={rank(section.number)} />)}
  </Svg>
})

const none: ReadonlySet<string> = new Set()

export function LocationMap({ geometry, section }: { geometry: StadiumGeometry; section: string }) {
  const theme = useTheme()
  const [width, setWidth] = useState(0)
  return <View accessible accessibilityRole="image" accessibilityLabel={`Phân khu ${section} trên sơ đồ MetLife`}
    onLayout={event => setWidth(event.nativeEvent.layout.width)}
    style={{ aspectRatio: geometry.width / geometry.height, overflow: 'hidden', borderRadius: radius.control, backgroundColor: theme.map.floor }}>
    {width > 0 && <Drawing geometry={geometry} open={none} marked={section} width={width} />}
  </View>
}

export function StadiumMap({ geometry, offers, inventory, onSelect }: {
  geometry: StadiumGeometry; offers: readonly SeatOffer[]; inventory: Inventory | null; onSelect: (sectionId: string) => void
}) {
  const theme = useTheme()
  const [width, setWidth] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const height = width * geometry.height / geometry.width
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const zoom = useSharedValue(1)
  const start = useSharedValue({ x: 0, y: 0, zoom: 1, focalX: 0, focalY: 0 })

  // Chuỗi khóa giữ nguyên tham chiếu, nhờ vậy số liệu mới không làm vẽ lại 146 khu.
  const openKey = offers.filter(offer => inventory?.sections.some(item => item.section_id === offer.sectionId && item.available > 0))
    .map(offer => offer.stadiumSection).sort().join()
  const open = useMemo(() => new Set(openKey ? openKey.split(',') : []), [openKey])

  function pick(left: number, top: number, scale: number) {
    const ratio = width / geometry.width
    const point = { x: left / ratio, y: top / ratio }
    const limit = reach / ratio / scale
    let best: { id: string; far: number } | null = null
    for (const offer of offers) {
      const section = geometry.sections.find(item => item.number === offer.stadiumSection)
      if (!section || !offer.sectionId) continue
      // Khu còn vé được ưu tiên hơn khu đã hết ở cùng khoảng cách.
      const far = Math.hypot(section.x - point.x, section.y - point.y) + (open.has(offer.stadiumSection) ? 0 : limit / 3)
      if (far <= limit && (!best || far < best.far)) best = { id: offer.sectionId, far }
    }
    if (best && acceptPress()) onSelect(best.id)
  }

  const bound = (value: number, size: number, scale: number) => {
    'worklet'
    return Math.min(0, Math.max(size - size * scale, value))
  }

  const pinch = Gesture.Pinch()
    .onStart(event => {
      start.set({ x: x.get(), y: y.get(), zoom: zoom.get(), focalX: event.focalX, focalY: event.focalY })
    })
    .onUpdate(event => {
      const from = start.get()
      const next = Math.min(maxZoom, Math.max(1, from.zoom * event.scale))
      zoom.set(next)
      // Điểm giữa hai ngón luôn đứng yên trên sơ đồ.
      x.set(bound(event.focalX - (from.focalX - from.x) * next / from.zoom, width, next))
      y.set(bound(event.focalY - (from.focalY - from.y) * next / from.zoom, height, next))
    })
    .onFinalize(() => { scheduleOnRN(setZoomed, zoom.get() > 1.02) })

  // Ở cỡ gốc, vuốt dọc phải cuộn trang nên chỉ kéo sơ đồ khi đang phóng to.
  const pan = Gesture.Pan().enabled(zoomed).maxPointers(1).minDistance(4)
    .onStart(() => { start.set({ x: x.get(), y: y.get(), zoom: zoom.get(), focalX: 0, focalY: 0 }) })
    .onUpdate(event => {
      const from = start.get()
      x.set(bound(from.x + event.translationX, width, zoom.get()))
      y.set(bound(from.y + event.translationY, height, zoom.get()))
    })

  const tap = Gesture.Tap().maxDistance(8).onEnd((event, success) => {
    if (success) scheduleOnRN(pick, (event.x - x.get()) / zoom.get(), (event.y - y.get()) / zoom.get(), zoom.get())
  })

  function zoomTo(factor: number) {
    const from = zoom.get()
    const next = Math.min(maxZoom, Math.max(1, factor ? from * factor : 1))
    const spring = { duration: 400, dampingRatio: 1, reduceMotion: ReduceMotion.System }
    zoom.set(withSpring(next, spring))
    x.set(withSpring(bound(width / 2 - (width / 2 - x.get()) * next / from, width, next), spring))
    y.set(withSpring(bound(height / 2 - (height / 2 - y.get()) * next / from, height, next), spring))
    setZoomed(next > 1.02)
  }

  const moving = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: zoom.get() / oversample }],
  }))

  return <View style={{ gap: space.m }}>
    <GestureDetector gesture={Gesture.Race(tap, Gesture.Simultaneous(pinch, pan))}>
      <View testID="stadium-map" accessible accessibilityRole="image"
        accessibilityLabel="Sơ đồ sân MetLife. Danh sách vé bên dưới có cùng các khu."
        onLayout={event => setWidth(event.nativeEvent.layout.width)}
        style={{ aspectRatio: geometry.width / geometry.height, overflow: 'hidden', borderRadius: radius.control, backgroundColor: theme.map.floor }}>
        {width > 0 && <Animated.View style={[{ position: 'absolute', transformOrigin: 'top left' }, moving]}>
          <Drawing geometry={geometry} open={open} width={width * oversample} />
        </Animated.View>}
      </View>
    </GestureDetector>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s }}>
        <View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 1, backgroundColor: theme.map.open, borderColor: theme.map.openLine }} />
        <Txt size="s" color={theme.muted} style={{ flexShrink: 1 }}>Khu còn vé, chạm để xem</Txt>
      </View>
      <IconButton name="minus" label="Thu nhỏ sơ đồ" disabled={!zoomed} onPress={() => zoomTo(1 / 1.6)} />
      <IconButton name="plus" label="Phóng to sơ đồ" onPress={() => zoomTo(1.6)} />
      <IconButton name="fit" label="Về toàn sân" disabled={!zoomed} onPress={() => zoomTo(0)} />
    </View>
  </View>
}
