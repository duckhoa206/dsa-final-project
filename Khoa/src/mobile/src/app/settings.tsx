// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Cài đặt: tình trạng kết nối và thông tin đồ án

import { View } from 'react-native'
import { serverUrl, useConnection } from '@/core'
import { Button } from '@/ui/button'
import { Icon } from '@/ui/icon'
import { Card, Screen } from '@/ui/screen'
import { Txt } from '@/ui/text'
import { space, useTheme } from '@/ui/theme'

const members = 'Phạm Đức Khoa, Châu Kim Huy, Nguyễn Ngọc Thiện và Nguyễn Hoàng Quân'

export default function Settings() {
  const theme = useTheme()
  const { state, check } = useConnection()
  const online = state === 'online'
  return <Screen>
    <Card title="Kết nối">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <Icon name={online ? 'done' : 'offline'} color={online ? theme.sold : state === 'offline' ? theme.danger : theme.muted} />
        <Txt style={{ flex: 1 }}>{online ? 'Đang kết nối với máy chủ vé' : state === 'offline' ? 'Không kết nối được máy chủ vé' : 'Đang kiểm tra kết nối'}</Txt>
      </View>
      {serverUrl !== '' && <Txt size="s" color={theme.muted} selectable>{serverUrl}</Txt>}
      {state === 'offline' && <Txt size="s" color={theme.muted}>
        Để điện thoại và máy tính cùng một mạng Wi-Fi, chạy lại npm run app trên máy tính rồi thử lại.
      </Txt>}
      <Button title="Kiểm tra lại" kind="secondary" busy={state === 'checking'} onPress={() => void check()} />
    </Card>
    <Card title="Đồ án">
      <Txt>Hệ thống giữ vé có thời hạn, môn Cấu trúc dữ liệu và giải thuật, nhóm 06.</Txt>
      <Txt>Thực hiện: {members}.</Txt>
      <Txt size="s" color={theme.muted}>Giảng viên hướng dẫn: ThS. Nguyễn Trần Thi Văn. Giao diện sáng tối theo cài đặt của máy.</Txt>
    </Card>
  </Screen>
}
