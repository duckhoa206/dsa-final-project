// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Bong bóng trợ lý vé nổi trên mọi màn hình, chạm để mở khung trò chuyện

import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, ActivityIndicator, Dimensions, Keyboard, Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View, type ScrollViewInstance } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { FadeIn, FadeInDown, FadeOut, FadeOutDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { scheduleOnRN } from 'react-native-worklets'
import { formatPrice, useAdvisor, type AdvisorMessage } from '@/core'
import { Button, IconButton } from './button'
import { Icon } from './icon'
import { Chip } from './screen'
import { Txt } from './text'
import { fonts, radius, sizes, space, touch, useTheme } from './theme'

const bubble = 56
const prompts = ['Cách đặt vé', 'Khu nào còn chỗ?', 'Khu đầy thì làm gì?', 'Khi nào hết hạn?']

function Reply({ message, onSupport, onLeave }: { message: AdvisorMessage; onSupport: () => void; onLeave: () => void }) {
  const theme = useTheme()
  const { result, status } = message
  return <View style={{ gap: space.m }}>
    <View style={{ alignSelf: 'flex-end', maxWidth: '85%', paddingVertical: 10, paddingHorizontal: space.l, borderRadius: radius.box, borderCurve: 'continuous', backgroundColor: theme.accentSoft }}>
      <Txt>{message.question}</Txt>
    </View>
    {status === 'pending' && <View accessibilityLabel="Trợ lý đang trả lời" style={{ alignSelf: 'flex-start' }}><ActivityIndicator color={theme.muted} /></View>}
    {status === 'error' && <Txt color={theme.danger} accessibilityRole="alert">{message.error}</Txt>}
    {status === 'stopped' && <Txt color={theme.muted}>Đã dừng trả lời.</Txt>}
    {result && <View style={{ gap: space.m }}>
      <Txt selectable>{result.answer}</Txt>
      {result.steps?.map((step, index) => <View key={step} style={{ flexDirection: 'row', gap: space.m }}>
        <Txt weight="bold" color={theme.accent} digits>{index + 1}</Txt><Txt style={{ flex: 1 }}>{step}</Txt>
      </View>)}
      {result.sections.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {result.sections.map(section => <Chip key={section.section_id}
          title={`Khu ${section.stadium_section ?? section.section_id}, còn ${section.available}${section.price_cents == null ? '' : `, ${formatPrice(section.price_cents)}`}`}
          onPress={() => { onLeave(); router.push(`/section/${encodeURIComponent(section.section_id)}`) }} />)}
      </View>}
      {result.reference?.action === 'map' && <Button title="Mở sơ đồ sân" kind="secondary" compact onPress={() => { onLeave(); router.navigate('/booking') }} />}
      {result.reference?.action === 'schedule' && <Button title="Mở lịch đấu" kind="secondary" compact onPress={() => { onLeave(); router.navigate('/matches') }} />}
      {message.ticketCode ? <Txt weight="semibold" selectable>Đã tạo phiếu hỗ trợ {message.ticketCode}.</Txt>
        : result.support_topic && <Button title="Tạo phiếu hỗ trợ" kind="secondary" compact busy={message.supportPending} onPress={onSupport} />}
      {message.supportError && <Txt size="s" color={theme.danger}>{message.supportError}</Txt>}
    </View>}
  </View>
}

function Chat({ advisor, onClose }: { advisor: ReturnType<typeof useAdvisor>; onClose: () => void }) {
  const theme = useTheme()
  const reduced = useReducedMotion()
  const { top, bottom } = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const { messages, busy, send, stop, createSupport } = advisor
  const [draft, setDraft] = useState('')
  const list = useRef<ScrollViewInstance>(null)
  const keyboard = useSharedValue(0)

  useEffect(() => {
    // Sự kiện này có cả khi bàn phím hiện, ẩn và đổi cỡ, ví dụ lúc bật thanh gợi ý.
    const change = Keyboard.addListener('keyboardWillChangeFrame', event => keyboard.set(withTiming(
      Math.max(0, Dimensions.get('screen').height - event.endCoordinates.screenY), { duration: event.duration || 250 })))
    return () => change.remove()
  }, [keyboard])
  const last = messages.at(-1)
  const reply = last?.result?.answer ?? last?.error
  useEffect(() => { if (reply) AccessibilityInfo.announceForAccessibility(reply) }, [reply])
  const toEnd = () => { if (messages.length) list.current?.scrollToEnd({ animated: true }) }
  const place = useAnimatedStyle(() => {
    const lift = Math.max(keyboard.get(), bottom) + 12
    return { bottom: lift, height: Math.min(580, height - top - 12 - lift) }
  })

  function ask(text: string) {
    const question = text.trim()
    if (!question || busy) return
    setDraft('')
    void send(question)
  }

  return <View style={{ position: 'absolute', inset: 0, zIndex: 8 }} accessibilityViewIsModal onAccessibilityEscape={onClose}>
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(140)} style={{ position: 'absolute', inset: 0 }}>
      <Pressable accessible={false} testID="advisor-backdrop" onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.4)' }} />
    </Animated.View>
    <Animated.View style={[{ position: 'absolute', left: 12, right: 12 }, place]} pointerEvents="box-none">
    <Animated.View entering={reduced ? undefined : FadeInDown.duration(240)} exiting={reduced ? undefined : FadeOutDown.duration(140)} style={{
      flex: 1, width: '100%', maxWidth: 440, alignSelf: 'flex-end', overflow: 'hidden', borderRadius: 20, borderCurve: 'continuous',
      borderWidth: 1, borderColor: theme.line, backgroundColor: theme.card,
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, paddingLeft: space.l, paddingRight: space.xs, paddingVertical: space.xs, borderBottomWidth: 1, borderColor: theme.line }}>
        <Icon name="chat" color={theme.accent} />
        <Txt weight="bold" accessibilityRole="header" style={{ flex: 1 }}>Trợ lý vé</Txt>
        <IconButton plain name="close" label="Đóng trợ lý" color={theme.muted} onPress={onClose} />
      </View>
    <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={{ padding: space.l, gap: space.xl }} keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive" onContentSizeChange={toEnd} onLayout={toEnd}>
      {messages.length === 0 && <View style={{ gap: space.m }}>
        <Txt size="l" weight="bold">Bạn cần hỏi gì về vé?</Txt>
        <Txt color={theme.muted}>Trợ lý đọc số vé hiện có để trả lời, không giữ hay hủy vé thay bạn.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {prompts.map(prompt => <Chip key={prompt} title={prompt} onPress={() => ask(prompt)} />)}
        </View>
      </View>}
      {messages.map(message => <Reply key={message.id} message={message} onSupport={() => void createSupport(message.id)} onLeave={onClose} />)}
    </ScrollView>
    <View style={{ borderTopWidth: 1, borderColor: theme.line, padding: space.m }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.s }}>
        <TextInput value={draft} onChangeText={setDraft} multiline rows={1} submitBehavior="blurAndSubmit" onSubmitEditing={() => ask(draft)}
          accessibilityLabel="Câu hỏi" placeholder="Nhập câu hỏi" placeholderTextColor={theme.muted} maxLength={300} returnKeyType="send"
          selectionColor={theme.accent} style={{
            flex: 1, minWidth: 0, minHeight: touch, maxHeight: 120, paddingHorizontal: space.m, paddingTop: 12, paddingBottom: 12,
            borderWidth: 1, borderColor: theme.input, borderRadius: radius.control, borderCurve: 'continuous',
            color: theme.ink, fontFamily: fonts.regular, fontSize: sizes.m,
          }} />
        <View style={{ height: touch, justifyContent: 'center' }}>
          {busy ? <IconButton name="stop" label="Dừng trả lời" onPress={stop} />
            : <IconButton name="send" label="Gửi câu hỏi" disabled={!draft.trim()} onPress={() => ask(draft)} />}
        </View>
      </View>
    </View>
    </Animated.View>
    </Animated.View>
  </View>
}

export function AdvisorBubble() {
  const theme = useTheme()
  const { top, bottom } = useSafeAreaInsets()
  const { width, height } = useWindowDimensions()
  const [open, setOpen] = useState(false)
  // Giữ ở đây để đóng khung rồi mở lại vẫn còn cuộc trò chuyện.
  const advisor = useAdvisor()
  const dragged = useRef(false)
  const x = useSharedValue(0)
  const y = useSharedValue(0)
  const start = useSharedValue({ x: 0, y: 0 })
  const base = Platform.OS === 'web' ? 92 : bottom + 68
  const farLeft = -(width - bubble - 2 * space.l)
  const farUp = -(height - top - base - bubble - 60)
  const setDragged = (value: boolean) => { dragged.current = value }

  // Kéo sang chỗ khác khi bong bóng che nội dung, thả ra thì dính vào mép gần nhất.
  const pan = Gesture.Pan().minDistance(8)
    .onStart(() => { start.set({ x: x.get(), y: y.get() }); scheduleOnRN(setDragged, true) })
    .onUpdate(event => {
      x.set(Math.min(0, Math.max(farLeft, start.get().x + event.translationX)))
      y.set(Math.min(0, Math.max(farUp, start.get().y + event.translationY)))
    })
    .onEnd(() => { x.set(withSpring(x.get() < farLeft / 2 ? farLeft : 0, { damping: 22, stiffness: 240 })) })
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }] }))

  if (open) return <Chat advisor={advisor} onClose={() => { Keyboard.dismiss(); setOpen(false) }} />
  return <GestureDetector gesture={pan}>
    <Animated.View style={[{ position: 'absolute', right: space.l, bottom: base, zIndex: 8 }, moved]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Mở trợ lý vé" onPressIn={() => setDragged(false)}
        onPress={() => { if (!dragged.current) setOpen(true) }} style={({ pressed }) => ({
          width: bubble, height: bubble, borderRadius: bubble / 2, alignItems: 'center', justifyContent: 'center',
          backgroundColor: theme.primary, boxShadow: '0 6px 18px rgba(0, 0, 0, 0.28)', opacity: pressed ? 0.85 : 1,
        })}>
        <Icon name="chat" size={26} color={theme.onPrimary} />
      </Pressable>
    </Animated.View>
  </GestureDetector>
}
