// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Trò chuyện với trợ lý vé

import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, ActivityIndicator, Dimensions, Keyboard, ScrollView, TextInput, View, type ScrollViewInstance } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { formatPrice, useAdvisor, type AdvisorMessage } from '@/core'
import { Button, IconButton } from '@/ui/button'
import { Chip, content } from '@/ui/screen'
import { Txt } from '@/ui/text'
import { fonts, radius, sizes, space, touch, useTheme } from '@/ui/theme'

const prompts = ['Cách đặt vé', 'Khu nào còn chỗ?', 'Khu đầy thì làm gì?', 'Khi nào hết hạn?']

function Reply({ message, onSupport }: { message: AdvisorMessage; onSupport: () => void }) {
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
          onPress={() => router.push(`/section/${encodeURIComponent(section.section_id)}`)} />)}
      </View>}
      {result.reference?.action === 'map' && <Button title="Mở sơ đồ sân" kind="secondary" compact onPress={() => router.navigate('/booking')} />}
      {result.reference?.action === 'schedule' && <Button title="Mở lịch đấu" kind="secondary" compact onPress={() => router.navigate('/matches')} />}
      {message.ticketCode ? <Txt weight="semibold" selectable>Đã tạo phiếu hỗ trợ {message.ticketCode}.</Txt>
        : result.support_topic && <Button title="Tạo phiếu hỗ trợ" kind="secondary" compact busy={message.supportPending} onPress={onSupport} />}
      {message.supportError && <Txt size="s" color={theme.danger}>{message.supportError}</Txt>}
    </View>}
  </View>
}

export default function Advisor() {
  const theme = useTheme()
  const { bottom } = useSafeAreaInsets()
  const { messages, busy, send, stop, createSupport } = useAdvisor()
  const [draft, setDraft] = useState('')
  const list = useRef<ScrollViewInstance>(null)
  const keyboard = useSharedValue(0)

  // Màn này phủ kín màn hình nên chiều cao bàn phím chính là phần bị che.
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
  const lifted = useAnimatedStyle(() => ({ paddingBottom: Math.max(keyboard.get(), bottom) + space.s }))

  function ask(text: string) {
    const question = text.trim()
    if (!question || busy) return
    setDraft('')
    void send(question)
  }

  return <View style={{ flex: 1, backgroundColor: theme.background }}>
    <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={[content, { gap: space.xl }]} keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive" onContentSizeChange={toEnd} onLayout={toEnd}>
      {messages.length === 0 && <View style={{ gap: space.m }}>
        <Txt size="l" weight="bold">Bạn cần hỏi gì về vé?</Txt>
        <Txt color={theme.muted}>Trợ lý đọc số vé hiện có để trả lời, không giữ hay hủy vé thay bạn.</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
          {prompts.map(prompt => <Chip key={prompt} title={prompt} onPress={() => ask(prompt)} />)}
        </View>
      </View>}
      {messages.map(message => <Reply key={message.id} message={message} onSupport={() => void createSupport(message.id)} />)}
    </ScrollView>
    <Animated.View style={[{ borderTopWidth: 1, borderColor: theme.line, backgroundColor: theme.card, paddingTop: space.s, paddingHorizontal: space.l }, lifted]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.s, width: '100%', maxWidth: 608, alignSelf: 'center' }}>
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
    </Animated.View>
  </View>
}
