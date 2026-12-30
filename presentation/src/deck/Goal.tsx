/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Trang cuối: bóng trên vạch tiến độ bay vào khung thành, rồi hiện GOAL! và SIUUUUU!!!
*/
import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { Ball } from './Frame'
import { cheerLetters, goalLetters } from './goalWords'
import './goal.css'

// Tọa độ trên slide 1920 × 1080. start là tâm bóng khi đứng cuối vạch tiến độ.
const start = { x: 1719, y: 1049 }
const bend = { x: 880, y: 860 }
const hit = { x: 1330, y: 500 }
const rest = { x: 1392, y: 752 }
const front = { left: 1130, right: 1800, top: 372, bottom: 788 }
const back = { left: 1196, right: 1734, top: 424, bottom: 746 }

// Lưới phồng ra quanh điểm bóng chạm, sức căng 0 là lưới đứng yên.
function net(pull: number) {
  const point = (x: number, y: number) => {
    const [dx, dy] = [x - hit.x, y - hit.y]
    const push = pull * Math.exp(-(dx * dx + dy * dy) / 26000)
    return `${(x + dx * push).toFixed(1)} ${(y + dy * push + 14 * push).toFixed(1)}`
  }
  const lines: string[] = []
  const columns = 18, rows = 11
  const x = (i: number) => back.left + (back.right - back.left) * i / columns
  const y = (i: number) => back.top + (back.bottom - back.top) * i / rows
  const line = (count: number, at: (i: number) => string) =>
    lines.push('M' + Array.from({ length: count + 1 }, (_, i) => at(i)).join('L'))
  for (let i = 0; i <= columns; i++) line(rows, j => point(x(i), y(j)))
  for (let j = 0; j <= rows; j++) line(columns, i => point(x(i), y(j)))
  return lines.join('')
}

// Hai bên và nóc nối khung trước với lưới sau.
const sides = Array.from({ length: 12 }, (_, i) => {
  const mix = (a: number, b: number) => a + (b - a) * i / 11
  const [outer, inner] = [mix(front.top, front.bottom), mix(back.top, back.bottom)]
  const [near, far] = [mix(front.left, front.right), mix(back.left, back.right)]
  return `M${front.left} ${outer}L${back.left} ${inner}M${front.right} ${outer}L${back.right} ${inner}M${near} ${front.top}L${far} ${back.top}`
}).join('')

// Mỗi chữ cái gồm khối nổi phía sau và mặt chữ, để từng chữ nảy lên riêng.
function Word({ name, letters }: { name: string; letters: string[] }) {
  return <g className={name}>{letters.map((d, i) => <g key={i}>
    {[14, 7, 0].map(depth => <path key={depth} className="letter-back" d={d} transform={`translate(0 ${depth})`} />)}
    <path className="letter-face" d={d} />
  </g>)}</g>
}

export function Goal({ still }: { still: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  // Chỉ xét lúc vào trang, bấm tạm dừng giữa chừng thì GSAP tự dừng.
  const skip = useRef(still)
  useLayoutEffect(() => {
    const context = gsap.context(() => {
      const ball = root.current!.querySelector('.goal-ball')!, mesh = root.current!.querySelector('.goal-net')!
      const flight = { t: 0 }, tension = { pull: 0 }
      const fly = () => {
        const { t } = flight, u = 1 - t
        gsap.set(ball, {
          x: u * u * start.x + 2 * u * t * bend.x + t * t * hit.x, y: u * u * start.y + 2 * u * t * bend.y + t * t * hit.y,
          // Bóng to lên khi lướt ngang trước mặt người xem.
          scale: 1 + 0.7 * t + 1.5 * Math.sin(Math.PI * t), rotation: -900 * t,
        })
      }
      fly()
      const tl = gsap.timeline({ delay: 1.05 })
        .set('.goal-ball', { opacity: 1 }, 0)
        .set(document.querySelector('.progress > span'), { opacity: 0 }, 0)
        .to(flight, { t: 1, duration: 0.95, ease: 'power1.in', onUpdate: fly }, 0)
        .to(tension, { pull: 0.55, duration: 0.12, ease: 'power2.out', onUpdate: () => mesh.setAttribute('d', net(tension.pull)) }, 0.93)
        .to(tension, { pull: 0, duration: 1.3, ease: 'elastic.out(1, 0.25)', onUpdate: () => mesh.setAttribute('d', net(tension.pull)) }, 1.05)
        .to(ball, { y: rest.y, duration: 0.85, ease: 'bounce.out' }, 1.05)
        .to(ball, { x: rest.x, rotation: '+=200', duration: 1.1, ease: 'power2.out' }, 1.05)
        .fromTo('.goal-word > g', { scale: 0, opacity: 0, transformOrigin: '50% 100%' },
          { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2)', stagger: 0.05 }, 1)
        .to('.goal-word', { scale: 1.15, opacity: 0, transformOrigin: '50% 50%', duration: 0.28, ease: 'power2.in' }, 2.6)
        .fromTo('.goal-cheer > g', { y: 110, scale: 0.4, opacity: 0, transformOrigin: '50% 100%' },
          { y: 0, scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(2)', stagger: 0.07 }, 2.85)
        // Một đợt sóng chạy qua các chữ, giống khán đài.
        .to('.goal-cheer > g', { y: -26, duration: 0.22, ease: 'sine.out', stagger: 0.06, yoyo: true, repeat: 1 }, 4.3)
        .to('.goal-cheer', { opacity: 0, duration: 0.6, ease: 'power1.inOut' }, 6.3)
      if (skip.current) tl.progress(1)
    }, root)
    return () => context.revert()
  }, [])
  return <div className="goal" ref={root} aria-hidden="true">
    <svg className="goal-post" viewBox="0 0 1920 1080">
      <path className="goal-sides" d={sides} />
      <path className="goal-net" d={net(0)} />
      <path className="goal-frame" d={`M${front.left} ${front.bottom}V${front.top}H${front.right}V${front.bottom}`} />
    </svg>
    <div className="goal-ball"><Ball /></div>
    <svg className="goal-words" viewBox="0 0 1920 1080">
      <Word name="goal-word" letters={goalLetters} />
      <Word name="goal-cheer" letters={cheerLetters} />
    </svg>
  </div>
}
