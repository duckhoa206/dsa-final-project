// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Nút hủy phải bấm hai lần, vì hủy rồi thì mất chỗ

import { useEffect, useState } from 'react'
import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'

export function CancelButton({ children, onConfirm, variant = 'ghost', ...props }: Omit<ComponentProps<typeof Button>, 'onClick'> & {
  onConfirm: () => void
}) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = window.setTimeout(() => setArmed(false), 4000)
    return () => window.clearTimeout(timer)
  }, [armed])

  return (
    <Button {...props} type="button" variant={armed ? 'destructive' : variant} onBlur={() => setArmed(false)}
      onClick={event => {
        // Nhấp đúp không được tính là đã xác nhận.
        if (event.detail > 1) return
        if (!armed) { setArmed(true); return }
        setArmed(false)
        onConfirm()
      }}>
      {armed ? 'Bấm lần nữa để hủy' : children}
    </Button>
  )
}
