// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 21/12/2026
// Nội dung: Di chuyển bong bóng trợ lý với chuột, cảm ứng và bàn phím

import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'

type Point = { x: number; y: number }
const margin = 16
const size = 54

function clamp(point: Point): Point {
  return {
    x: Math.max(margin, Math.min(window.innerWidth - margin - size, point.x)),
    y: Math.max(margin, Math.min(window.innerHeight - margin - size, point.y)),
  }
}

export function useChatLauncher() {
  const [position, setPosition] = useState<Point | null>(null)
  const drag = useRef<{ id: number; start: Point; offset: Point; moved: boolean } | null>(null)
  const suppressClick = useRef(false)

  useEffect(() => {
    function resize() { setPosition(point => point ? clamp(point) : null) }
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])

  function down(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return
    const bounds = (event.currentTarget.parentElement ?? event.currentTarget).getBoundingClientRect()
    suppressClick.current = false
    drag.current = { id: event.pointerId, start: { x: event.clientX, y: event.clientY },
      offset: { x: event.clientX - bounds.left, y: event.clientY - bounds.top }, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    if (!current.moved && Math.hypot(event.clientX - current.start.x, event.clientY - current.start.y) < 6) return
    current.moved = true
    setPosition(clamp({ x: event.clientX - current.offset.x, y: event.clientY - current.offset.y }))
  }

  function end(event: PointerEvent<HTMLButtonElement>) {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    suppressClick.current = current.moved
    drag.current = null
    if (current.moved && event.type === 'pointerup') {
      setPosition(clamp({ x: event.clientX - current.offset.x, y: event.clientY - current.offset.y }))
    }
  }

  function keyboard(event: KeyboardEvent<HTMLButtonElement>) {
    const direction: Record<string, Point> = {
      ArrowLeft: { x: -24, y: 0 }, ArrowRight: { x: 24, y: 0 },
      ArrowUp: { x: 0, y: -24 }, ArrowDown: { x: 0, y: 24 },
    }
    const offset = direction[event.key]
    if (!offset || !event.altKey) return
    event.preventDefault()
    const origin = event.currentTarget.getBoundingClientRect()
    setPosition(clamp({ x: origin.left + offset.x, y: origin.top + offset.y }))
  }

  return {
    position, pointer: { onPointerDown: down, onPointerMove: move, onPointerUp: end, onPointerCancel: end, onKeyDown: keyboard },
    canToggle: (keyboardClick: boolean) => keyboardClick || !suppressClick.current,
  }
}
