import { ArrowRight, CircleHelp, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function BookingShortcuts({ onLookup, onHelp }: { onLookup: () => void; onHelp: () => void }) {
  return (
    <Card className="dashboard-panel shortcuts-panel">
      <CardHeader className="panel-header"><CardTitle><h2>Thao tác nhanh</h2></CardTitle></CardHeader>
      <CardContent className="shortcut-list">
        <Button variant="ghost" onClick={onLookup}>
          <Search aria-hidden="true" />
          <span><strong>Tra mã giữ vé</strong><small>Xem trạng thái và hạn giữ</small></span>
          <ArrowRight aria-hidden="true" />
        </Button>
        <Button variant="ghost" onClick={onHelp}>
          <CircleHelp aria-hidden="true" />
          <span><strong>Hướng dẫn đặt vé</strong><small>Chọn khu, giữ chỗ và tra mã</small></span>
          <ArrowRight aria-hidden="true" />
        </Button>
      </CardContent>
    </Card>
  )
}
