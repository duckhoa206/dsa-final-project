// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 28/12/2026
// Nội dung: Đếm ngược thời gian giữ vé

import { useEffect, useState } from 'react'
import './HoldCountdown.css'

export function HoldCountdown({ deadline }: { deadline: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    let timer: number
    function tick() {
      const current = Date.now()
      setNow(current)
      const remaining = deadline - current
      if (remaining > 0) timer = window.setTimeout(tick, remaining % 1000 + 1)
    }
    tick()
    return () => window.clearTimeout(timer)
  }, [deadline])

  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000))
  const time = [Math.floor(seconds / 60), seconds % 60].map(value => String(value).padStart(2, '0')).join(':')
  // Font không có chữ số đều nhau nên mỗi ký tự nằm trong một ô cố định.
  return <strong className="hold-countdown" role="timer" aria-live="off"
    aria-label="Thời gian giữ ghế còn lại">
    {[...time].map((char, index) => <span key={index} data-colon={char === ':' || undefined}>{char}</span>)}
  </strong>
}
