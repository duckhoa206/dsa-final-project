// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Thông báo lỗi dùng chung

import { Alert, AlertDescription } from '@/components/ui/alert'

export function ErrorNotice({ message }: { message: string }) {
  return <Alert variant="destructive"><AlertDescription>{message}</AlertDescription></Alert>
}
