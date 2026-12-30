/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Điều khiển theo vị trí tuyệt đối và đồng hồ đơn điệu, bù độ trễ khi tự chạy.
*/
import { useEffect, useLayoutEffect, useReducer, useState } from 'react'
import { gsap } from 'gsap'
import { cues, shortStart, shortEnd } from '../slides/plan'

const fromHash = () => Math.max(0, cues.findIndex(item => item.hash === location.hash))
const motion = matchMedia('(prefers-reduced-motion: reduce)')
// Dùng mili giây cho cả mốc bắt đầu và thời lượng, tránh lệch một nhịp khi đổi sang giây.
// Cột ghi chú chiếm chỗ bên phải, slide thu nhỏ vào phần còn lại để không bị che.
export const notesWidth = () => Math.min(480, innerWidth * 0.4)
const now = () => Math.floor(performance.now())

function initial() {
  return {
    index: fromHash(), auto: false, short: false, paused: false, menu: false, notes: false,
    start: now(), elapsed: 0, reduced: motion.matches, playMedia: false,
  }
}
type State = ReturnType<typeof initial>
type Action = 'next' | 'prev' | 'auto' | 'pause' | 'menu' | 'short' | 'tick' | 'motion' | 'media' | 'notes' | number
const frozen = (s: State) => s.paused || s.menu
const elapsed = (s: State, time: number) => frozen(s) ? s.elapsed : time - s.start

function reduce(s: State, { action, time }: { action: Action; time: number }): State {
  const last = s.short ? shortEnd : cues.length - 1
  const used = elapsed(s, time)
  const jump = (index: number, offset = 0): State => ({
    ...s, index, menu: false, start: time - offset, elapsed: offset,
    short: s.short && !!cues[index].slide.short, playMedia: false,
  })
  switch (action) {
    case 'next': return s.index === last ? { ...s, auto: false } : jump(s.index + 1)
    case 'prev': return s.index === (s.short ? shortStart : 0) ? s : jump(s.index - 1)
    case 'short': return { ...jump(s.short ? 0 : shortStart), short: !s.short }
    case 'motion': return { ...s, reduced: motion.matches, playMedia: false }
    case 'media': return { ...s, playMedia: !s.playMedia }
    case 'notes': return { ...s, notes: !s.notes }
    case 'menu': return { ...s, menu: !s.menu, elapsed: used, start: time - used }
    case 'pause': return { ...s, paused: !s.paused, elapsed: used, start: time - used }
    case 'auto': {
      const carry = used >= cues[s.index].duration * 1000 ? 0 : used
      return { ...s, auto: !s.auto, elapsed: carry, start: time - carry }
    }
    case 'tick': {
      if (frozen(s)) return s
      let index = s.index
      let remaining = used
      while (s.auto && remaining >= cues[index].duration * 1000) {
        if (index === last) return { ...jump(last, cues[last].duration * 1000), auto: false }
        remaining -= cues[index++].duration * 1000
      }
      return index === s.index ? { ...s, elapsed: used } : jump(index, remaining)
    }
    default: return action === s.index ? { ...s, menu: false, start: time - used } : jump(action)
  }
}

const keys: Record<string, Action> = {
  arrowright: 'next', pagedown: 'next',
  arrowleft: 'prev', pageup: 'prev', a: 'auto', p: 'pause', g: 'menu', d: 'short', n: 'notes',
}

export function toggleFullscreen() {
  const request = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
  request.catch(() => console.warn('Trình duyệt từ chối chế độ toàn màn hình.'))
}

export function useDeck() {
  const [state, dispatch] = useReducer(reduce, undefined, initial)
  const send = (action: Action) => dispatch({ action, time: now() })
  const [scale, setScale] = useState(1)
  const cue = cues[state.index]
  const stopped = frozen(state)
  const intro = (cue.intro ?? 0) * 1000
  const entering = state.elapsed < intro

  useLayoutEffect(() => {
    history.replaceState(null, '', cue.hash)
    document.title = cue.slide.title + ' | Nhóm 06'
  }, [cue])

  useLayoutEffect(() => {
    gsap.globalTimeline.paused(stopped)
    return () => { gsap.globalTimeline.resume() }
  }, [stopped])

  useEffect(() => {
    if (stopped || (!entering && !state.auto)) return
    const deadline = state.start + (entering ? intro : cue.duration * 1000)
    const id = setTimeout(() => send('tick'), Math.max(1, deadline - now()))
    return () => clearTimeout(id)
  }, [state, stopped, entering, intro, cue])

  useLayoutEffect(() => {
    const resize = () => setScale(Math.min((innerWidth - (state.notes ? notesWidth() : 0)) / 1920, innerHeight / 1080))
    const route = () => send(fromHash())
    const changeMotion = () => send('motion')
    function key(event: KeyboardEvent) {
      if (event.ctrlKey || event.altKey || event.metaKey) return
      // Đang gõ ghi chú thì phím mũi tên và chữ cái thuộc về ô nhập.
      if (event.target instanceof HTMLTextAreaElement) {
        if (event.key === 'Escape') event.target.blur()
        return
      }
      const key = event.key.toLowerCase()
      if (event.target instanceof HTMLButtonElement && (key === 'enter' || key === ' ')) return
      if (key === 'f') {
        event.preventDefault()
        toggleFullscreen()
        return
      }
      if (state.menu && key === 'escape') return send('menu')
      if (/^[1-9]$/.test(key)) return send(cues.findIndex(c => c.page === Number(key)))
      if (state.menu && key !== 'g') return
      if (Object.hasOwn(keys, key)) {
        event.preventDefault()
        if (!event.repeat || ['next', 'prev'].includes(String(keys[key]))) send(keys[key])
      }
    }
    resize()
    window.addEventListener('hashchange', route)
    window.addEventListener('resize', resize)
    window.addEventListener('keydown', key)
    motion.addEventListener('change', changeMotion)
    return () => {
      window.removeEventListener('hashchange', route)
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', key)
      motion.removeEventListener('change', changeMotion)
    }
  }, [state.menu, state.notes])
  return { state, cue, stopped, entering, scale, send }
}

export type Deck = ReturnType<typeof useDeck>
