/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Phát lại hai hàng chờ, cấp vé đúng khu và gỡ người tự hủy ở giữa.
*/
import { useCallback } from 'react'
import { useReplay, useTrace } from '../dsa/replay'
import './S06.css'

type Area = { held: number; waiting: number[] }
type Frame = { A: Area; B: Area; cancelled?: number }
type Props = { step: number; reduced: boolean }
const ticket = 315
const front = 602
const gap = 218
const seat = (index: number) => front + index * gap

function Lane({ area, before, after }: { area: string; before: Area; after: Area }) {
  const ids = [before.held, ...before.waiting]
  return <g transform={`translate(0 ${area === 'A' ? 207 : 492})`}>
    <text x="0" y="14" className="s06-name">Khu {area}</text>
    <path className="s06-ticket" d={`M${ticket - 101} -67 h202 v49 a18 18 0 0 0 0 36 v49 h-202 v-49 a18 18 0 0 0 0 -36 Z`} />
    <path className="s06-arrow" d="M503 0 H440 m18 -14 -18 14 18 14" />
    <path className="s06-rail" d="M520 -86 H1148 M520 86 H1148" />
    {ids.map((id, index) => {
      const waiting = index > 0
      const x = waiting ? seat(index - 1) : ticket
      const leaving = id !== after.held && !after.waiting.includes(id)
      return <g key={id} transform={`translate(${x} 0)`}>
        <g className={`s06-id-${id} ${leaving ? 's06-leaving' : ''}`}>
          {waiting && <circle r="62" className={id === after.held ? 's06-transfer' : 's06-wait'} />}
          <text className={waiting && id !== after.held ? 's06-code' : 's06-code s06-held'} y="15">#{id}</text>
          {leaving && <path className="s06-strike" d="M-57 44 L57 -44" />}
        </g>
      </g>
    })}
  </g>
}

function Diagram({ frames, step, reduced }: Props & { frames: Frame[] }) {
  const [start, promoted, appended, removed] = frames
  const before = step === 3 ? appended : start
  const after = step === 3 ? removed : step === 2 ? promoted : start
  const root = useReplay(reduced, useCallback(tl => {
    if (step === 1) {
      // Mã tăng theo thứ tự đăng ký trong kịch bản CLI.
      const arrivals = [...start.A.waiting, ...start.B.waiting].sort((a, b) => a - b)
      arrivals.forEach((id, i) => tl.from('.s06-id-' + id, { x: 96, opacity: 0 }, 0.35 + i * 0.58))
      return
    }
    if (step === 3) {
      appended.A.waiting.filter(id => !promoted.A.waiting.includes(id)).forEach((id, i) => {
        tl.from('.s06-id-' + id, { opacity: 0, x: 86 }, i * 0.48)
      })
      tl.from('.s06-pointer', { opacity: 0, y: -20 }, 1)
    }
    tl.addLabel('cancel', step === 2 ? 0.65 : 2.1)
      .from('.s06-strike', { opacity: 0, duration: 0.16 }, 'cancel')
      .to('.s06-leaving', { opacity: 0, y: -50, duration: 0.36 }, 'cancel+=0.6')
    if (step === 3) tl.to('.s06-pointer', { opacity: 0 }, 'cancel+=0.5')
    if (step === 2) {
      tl.to('.s06-id-' + after.A.held, { x: ticket - front, duration: 0.82 }, 'cancel+=1')
        .to('.s06-transfer', { opacity: 0, duration: 0.18 }, 'cancel+=1.63')
    }
    after.A.waiting.forEach((id, i) => {
      const from = before.A.waiting.indexOf(id)
      if (i !== from) tl.to('.s06-id-' + id, { x: seat(i) - seat(from), duration: 0.68 }, 'cancel+=1.24')
    })
    tl.from('.s06-result', { opacity: 0 }, 'cancel+=1.88')
  }, [step, after, before, start, appended, promoted]))

  return <div ref={root} className="s06-body">
    <b className="requirement">R4</b>
    <svg viewBox="0 0 1152 670" role="img" aria-label="Hai hàng chờ riêng, người đầu hàng đứng gần vé nhất.">
      <text x={ticket} y="55" className="s06-label">Đang giữ</text>
      <text x={front} y="55" className="s06-label">Đầu hàng</text>
      <text x={seat(2)} y="55" className="s06-label">Cuối hàng</text>
      <path className="s06-divider" d="M0 350 H1150" />
      {(['A', 'B'] as const).map(area => <Lane key={area} area={area} before={before[area]} after={after[area]} />)}
      {step === 3 && <g className="s06-pointer" transform={`translate(${seat(before.A.waiting.indexOf(after.cancelled!))} 0)`}>
        <text y="56">#{after.cancelled}</text>
        <path d="M0 70 V132 m-11 -14 11 14 11 -14" />
      </g>}
    </svg>
    <aside>
      {step === 1 ? <>
        <h2>Hai hàng độc lập</h2>
        <p>Mỗi khu chỉ có một vé.</p>
        <p>Ở khu A, <b>#{start.A.waiting[0]}</b> đến trước <b>#{start.A.waiting[1]}</b>.</p>
        <p>Ở khu B, <b>#{start.B.waiting[0]}</b> chờ vé của <b>#{start.B.held}</b>.</p>
        <div className="s06-result">Vé trống ở khu nào thì cấp cho đầu hàng khu đó.</div>
      </> : step === 2 ? <>
        <h2>Hủy <b>#{after.cancelled}</b> ở khu A</h2>
        <p>Người đầu hàng nhận vé.</p>
        <div className="s06-result">
          <b className="cost">#{after.A.held}</b>
          Từ chờ sang giữ, mã không đổi.
          <p><b>#{after.A.waiting[0]}</b> lên đầu hàng A.</p>
          <p>Khu B không đổi.</p>
        </div>
      </> : <>
        <h2>Gỡ ở giữa hàng</h2>
        <p><b>#{appended.A.waiting[1]}</b> và <b>#{appended.A.waiting[2]}</b> vào hàng A.</p>
        <p><b>#{after.cancelled}</b> tự hủy. Chỉ mục theo mã trỏ thẳng đến nút cần gỡ.</p>
        <div className="s06-result">
          <b className="cost">O(1)</b>
          Thời gian gỡ kỳ vọng trong khu.
          <p><b>#{after.A.waiting[0]}</b> vẫn đứng trước <b>#{after.A.waiting[1]}</b>.</p>
        </div>
      </>}
    </aside>
  </div>
}

export default function S06(props: Props) {
  const frames = useTrace<Frame>('queue')
  if (!frames) return null
  return frames.length ? <Diagram key={props.step} {...props} frames={frames} /> : <p>Thiếu dữ liệu hàng chờ.</p>
}
