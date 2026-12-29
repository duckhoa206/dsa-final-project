/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Bảng Q1–Q4 và phương án chọn, loại cho từng yêu cầu.
*/
import { useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import './S03.css'

const columns = [
  { title: 'Mã', width: 132, step: 1 },
  { code: 'Q1', title: 'Cần thứ tự?', width: 220, step: 1 },
  { code: 'Q2', title: 'Khóa và tải', width: 248, step: 1 },
  { code: 'Q3', title: 'Xấu nhất', width: 237, step: 2 },
  { code: 'Q4', title: 'Thực tế', width: 253, step: 2 },
  { title: 'Chọn', width: 246, step: 3 },
  { title: 'Đã loại', width: 424, step: 3 },
]

const rows = [
  ['R1', 'Không', 'Mã duy nhất\nĐọc nhiều', <>Quét <b>O(n)</b><br />là quá chậm</>,
    'Lịch sử chỉ dài thêm', 'Bảng băm', 'Mảng quét, mảng sắp xếp,\ncây cân bằng'],
  ['R2', 'Lấy nhỏ nhất', 'Cặp (hạn, mã)', <>Xem liên tục,<br />phải ổn định</>,
    'Trùng hạn thì xét mã', 'Min-heap', 'Quét, mảng sắp xếp,\ncây cân bằng'],
  ['R3', 'Vị trí bất kỳ', 'Theo mã', <>Không quét<br />mọi lượt giữ</>,
    'Phải khớp với R2', 'Heap + vị trí', 'Xóa lười'],
  ['R4', 'Thứ tự đến', 'Theo khu', <>Hàng dài<br />vẫn nhanh</>,
    'Có người bỏ chờ', 'Hàng chờ\ntừng khu', 'Một hàng chung'],
]

export default function S03({ step, reduced }: { step: number; reduced: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const previous = useRef(0)

  useLayoutEffect(() => {
    const from = previous.current
    previous.current = step
    if (reduced || step < 2 || step !== from + 1) return
    const context = gsap.context(() => {
      gsap.timeline({ defaults: { duration: 0.27, ease: 'power2.out' } })
        .from(`[data-reveal="${step}"]`, { opacity: 0 })
    }, root)
    return () => context.revert()
  }, [step, reduced])

  return <div className="s03-body" ref={root} data-step={step}>
    <table className="s03-table" aria-label="Phân tích Q1–Q4 cho từng yêu cầu">
      <colgroup>{columns.map(({ title, width }) => <col key={title} style={{ width }} />)}</colgroup>
      <thead>
        <tr>{columns.map(({ title, code, step: reveal }) =>
          <th key={title} scope="col" data-reveal={reveal}>
            {reveal <= step && <>{code && <b>{code}</b>}{title}</>}
          </th>)}</tr>
      </thead>
      <tbody>
        {rows.map(([code, ...answers]) => <tr key={String(code)}>
          <th scope="row"><b>{code}</b></th>
          {answers.map((answer, index) => {
            const { title, step: reveal } = columns[index + 1]
            return <td key={title} data-reveal={reveal}>{reveal <= step && answer}</td>
          })}
        </tr>)}
      </tbody>
    </table>
    {step >= 2 && <p className="s03-note" data-reveal="2">
      <span><b>n</b> là số lượt trong toàn bộ lịch sử.</span>
    </p>}
  </div>
}
