// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 30/12/2026
// Nội dung: Khung báo kết quả sau khi xác nhận, hủy hoặc hết hạn vé

import { useRef } from 'react'
import { Check, TimerOff, X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { Button } from '@/components/ui/button'
import type { Inventory } from '../api/tickets'
import { formatOfferPrice, sectionLabel, zoneOf } from '../data/demo-seats'
import type { SeatOffer } from '../data/demo-seats'
import { dismissOutcome, useOutcomes } from '../lib/outcomes'
import type { Outcome } from '../lib/outcomes'
import './OutcomeDialog.css'

function describe({ hold, promoted, waited }: Outcome) {
  if (hold.status === 'CONFIRMED') return {
    icon: Check, title: 'Xác nhận vé thành công', text: 'Vé này là của bạn. Giữ lại mã để tra cứu khi cần.',
  }
  if (hold.status === 'EXPIRED') return {
    icon: TimerOff, title: 'Lượt giữ vé đã hết hạn', text: 'Quá thời gian giữ mà chưa xác nhận nên vé đã được nhả ra.',
  }
  if (waited) return { icon: X, title: 'Bạn đã rời hàng chờ', text: 'Lượt này không còn được xếp để nhận vé.' }
  return {
    icon: X, title: 'Hủy lượt giữ thành công',
    text: promoted ? `Vé đã chuyển cho người chờ đầu tiên, mã ${promoted}.` : 'Vé đã được trả lại để người khác đặt.',
  }
}

export function OutcomeDialog({ offers, inventory, onBook }: {
  offers: readonly SeatOffer[]; inventory: Inventory | null; onBook: () => void
}) {
  const queue = useOutcomes()
  const last = useRef<Outcome>(undefined)
  const outcome = queue[0]
  // Giữ nội dung cũ trong lúc khung mờ đi.
  if (outcome) last.current = outcome
  const shown = outcome ?? last.current
  if (!shown) return null
  const { hold } = shown
  const { icon: Icon, title, text } = describe(shown)
  const offer = offers.find(item => item.sectionId === hold.section_id)
  const seated = offer && hold.expires_at !== null && !zoneOf(inventory, hold.section_id)

  return (
    <Dialog.Root open={Boolean(outcome)} onOpenChange={open => { if (!open) dismissOutcome() }}>
      <Dialog.Portal>
        <Dialog.Overlay className="outcome-overlay" />
        <Dialog.Content key={`${hold.hold_id}-${hold.status}`} className="outcome" data-status={hold.status}>
          <span className="outcome-icon"><Icon aria-hidden="true" /></span>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{text}</Dialog.Description>
          <dl>
            <div><dt>Mã giữ vé</dt><dd>{hold.hold_id}</dd></div>
            <div><dt>Vị trí</dt><dd>{sectionLabel(offers, hold.section_id)}
              {seated && `, hàng ${offer.row}${offer.number == null ? '' : `, ghế ${offer.number}`}`}</dd></div>
            {offer && <div><dt>Giá vé</dt><dd>{formatOfferPrice(offer.priceCents)}</dd></div>}
          </dl>
          <div className="outcome-actions">
            {hold.status !== 'CONFIRMED' && <Button variant="outline" onClick={() => { dismissOutcome(); onBook() }}>Chọn vé khác</Button>}
            <Dialog.Close asChild><Button>{queue.length > 1 ? `Xem tiếp (còn ${queue.length - 1})` : 'Đã hiểu'}</Button></Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
