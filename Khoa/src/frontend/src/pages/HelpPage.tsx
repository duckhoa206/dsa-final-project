// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Trang hướng dẫn giữ vé

import { Button } from '@/components/ui/button'
import type { TicketsClient } from '../api/tickets'
import { statusLabels } from '../lib/labels'

const meanings = [
  ['HELD', 'Chỗ đang dành cho bạn. Xác nhận trước khi đồng hồ về 00:00.'],
  ['CONFIRMED', 'Vé đã chốt, chỗ không còn bán lại.'],
  ['WAITING', 'Khu đã đầy. Đến lượt thì bạn được cấp chỗ theo thứ tự đăng ký.'],
  ['EXPIRED', 'Quá hạn chưa xác nhận. Chỗ được chuyển cho người chờ.'],
  ['CANCELLED', 'Lượt đã hủy, chỗ được trả lại.'],
] as const

export function HelpPage({ tickets, onBook }: { tickets: TicketsClient; onBook: () => void }) {
  return (
    <div className="help">
      <section className="help-panel" aria-labelledby="help-steps">
        <h2 id="help-steps">Cách giữ vé</h2>
        <ol>
          <li>Chọn khu còn vé trên sơ đồ hoặc một dòng trong danh sách. Chỗ được giữ ngay khi chọn.</li>
          <li>Bấm Tiếp tục rồi Xác nhận vé trước khi đồng hồ kết thúc.</li>
          <li>Lưu mã giữ vé. Vào Tra mã vé để xem lại, xác nhận hoặc hủy.</li>
          {tickets.operations && <li>Khu đã đầy thì nhập mã khách để đăng ký chờ.</li>}
        </ol>
        <Button onClick={onBook}>Đặt vé</Button>
      </section>
      <section className="help-panel" aria-labelledby="help-states">
        <h2 id="help-states">Trạng thái của một lượt</h2>
        <dl className="help-states">
          {meanings.map(([status, meaning]) => (
            <div key={status}><dt>{statusLabels[status]}</dt><dd>{meaning}</dd></div>
          ))}
        </dl>
      </section>
    </div>
  )
}
