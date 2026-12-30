/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Trang cảm ơn và mời đặt câu hỏi.
*/
import './S13.css'

const facts = [
  ['Đồ án', 'Hệ thống quản lý đặt vé sự kiện thể thao'],
  ['Thực hiện', 'Nhóm 06'],
  ['Giảng viên hướng dẫn', 'ThS. Nguyễn Trần Thi Văn'],
]

export default function Closing({ title }: { title: string }) {
  return <section className="title-page s13">
    <h1>{title.replace(' và', '\nvà')}</h1>
    <p>Mời thầy và các bạn đặt câu hỏi.</p>
    <dl>{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
  </section>
}
