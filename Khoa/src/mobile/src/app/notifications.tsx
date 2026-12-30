// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Nhật ký thông báo vé trên máy này

import { router } from 'expo-router'
import { useEffect } from 'react'
import { View } from 'react-native'
import { noticeTime, noticeTitle, sectionLabel, useNotices, useStadium, type NoticeKind } from '@/core'
import { Card, Empty, Row, Screen } from '@/ui/screen'
import { space, useTheme } from '@/ui/theme'

export default function Notifications() {
  const theme = useTheme()
  const { notices, markSeen } = useNotices()
  const offers = useStadium().data?.offers ?? []
  // Thông báo tới lúc đang xem cũng tính là đã đọc.
  useEffect(markSeen, [notices, markSeen])
  const color = (kind: NoticeKind) => kind === 'CONFIRMED' ? theme.sold : kind === 'CANCELLED' || kind === 'LEFT' ? theme.alert
    : kind === 'EXPIRED' ? theme.muted : theme.primary
  return <Screen>
    <Card>
      {notices.length === 0 ? <Empty title="Chưa có thông báo">Khi bạn giữ, xác nhận hoặc hủy vé, kết quả sẽ được ghi ở đây.</Empty>
        : <View style={{ marginVertical: -space.s }}>{notices.map((notice, index) => <Row key={`${notice.hold_id}-${notice.kind}-${notice.at}`}
          first={index === 0} title={noticeTitle(notice)} detail={`${sectionLabel(offers, notice.section_id)} · ${noticeTime(notice.at)}`}
          left={<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color(notice.kind) }} />}
          onPress={() => router.push(`/ticket/${notice.hold_id}`)} />)}</View>}
    </Card>
  </Screen>
}
