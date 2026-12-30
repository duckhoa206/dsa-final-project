/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Điều kiện đổi phương án, phân công nhóm.
*/
import './S12.css'

const alternatives = [
  ['Cần tra theo khoảng mã', 'Chuyển sang cây cân bằng'],
  ['Hủy nhiều, ít xem hạn', 'Xóa lười có lợi hơn'],
  ['Mọi lượt có cùng thời lượng giữ', 'Hàng đợi theo thứ tự cấp vé có thể đủ'],
]

const members = [
  ['Huy', 'Bảng băm, lưu/nạp'],
  ['Khoa', 'Heap, giao diện'],
  ['Thiện', 'Hủy và xác nhận'],
  ['Quân', 'Hàng chờ, CLI'],
]

export default function S12() {
  return <div className="s12-body">
    <dl className="s12-alternatives" aria-label="Điều kiện đổi phương án">
      {alternatives.map(([condition, choice]) => <div key={condition}>
        <dt>{condition}</dt>
        <dd><span aria-hidden="true">→</span>{choice}</dd>
      </div>)}
    </dl>
    <dl className="s12-members" aria-label="Phân công nhóm">
      {members.map(([member, role]) => <div key={member}>
        <dt>{member}</dt>
        <dd>{role}</dd>
      </div>)}
    </dl>
  </div>
}
