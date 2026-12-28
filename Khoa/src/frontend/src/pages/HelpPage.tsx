// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Trang hướng dẫn giữ vé

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { TicketsClient } from '../api/tickets'

export function HelpPage({ tickets }: { tickets: TicketsClient }) {
  return (
    <Card className="single-card">
      <CardHeader><CardTitle><h2>Cách giữ vé</h2></CardTitle></CardHeader>
      <CardContent className="help">
        <ol>
          <li>Chọn vị trí còn vé trên sơ đồ hoặc chọn một dòng vé demo trong danh sách.</li>
          <li>Vé còn chỗ được giữ ngay khi chọn. Nếu khu đã đầy, nhập mã khách để đăng ký chờ.</li>
          <li>Lưu mã giữ vé để tra trạng thái. Xác nhận trước khi đồng hồ đếm ngược kết thúc.</li>
        </ol>
        {tickets.operations && (
          <>
            <p>Chọn vé còn trống để giữ chỗ. Với vị trí hết vé, bạn có thể đăng ký chờ. Vào Tra mã vé để xác nhận hoặc hủy lượt.</p>
          </>
        )}
      </CardContent>
    </Card>
  )
}
