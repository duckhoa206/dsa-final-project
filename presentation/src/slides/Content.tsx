/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Ghép bìa, trang cảm ơn, hai demo và thân các trang phân tích.
*/
import type { Cue } from './plan'
import { Demo } from '../deck/Demo'
import type { ComponentType, RefObject } from 'react'
import { Heap } from '../dsa/Heap'
import S02 from './S02'
import S03 from './S03'
import S04 from './S04'
import S06 from './S06'
import S07 from './S07'
import S08 from './S08'
import S11 from './S11'
import S12 from './S12'
import Closing from './S13'

const bodies: Record<number, ComponentType<{ step: number; reduced: boolean }>> = {
  2: S02, 3: S03, 4: S04, 5: Heap, 6: S06, 7: S07, 8: S08, 11: S11, 12: S12,
}

const members = [
  ['Phạm Đức Khoa', '24149170'],
  ['Châu Kim Huy', '24162040'],
  ['Nguyễn Ngọc Thiện', '24126216'],
  ['Nguyễn Hoàng Quân', '25133057'],
]

function Cover({ title }: { title: string }) {
  return <section className="title-page">
    <h1>{title.replace('thống ', 'thống\n').replace('vé ', 'vé\n')}</h1>
    <p>Đồ án cuối kỳ Cấu trúc dữ liệu và Giải thuật</p>
    <b className="course">261DASA230179_06</b>
    <div className="team">
      <h2>Nhóm <b>06</b></h2>
      <ul>{members.map(([name, id]) =>
        <li key={name}>{name}{id && <b>{id}</b>}</li>)}</ul>
    </div>
    <p className="advisor">GVHD: ThS. Nguyễn Trần Thi Văn</p>
  </section>
}

export function Content({ cue, reduced, screen }: { cue: Cue; reduced: boolean; screen: RefObject<HTMLVideoElement | null> }) {
  if (cue.page === 1) return <Cover title={cue.slide.title} />
  if (cue.page === 13) return <Closing title={cue.slide.title} />
  if (cue.clip) return <Demo {...{ cue, reduced, screen }} />
  const Body = bodies[cue.page]
  return <section className="analysis">
    <h1>{cue.slide.title}</h1>
    {Body && <Body key={cue.page === 5 ? cue.step : cue.page} step={cue.step} reduced={reduced} />}
  </section>
}
