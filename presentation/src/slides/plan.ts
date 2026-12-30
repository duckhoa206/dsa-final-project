/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Thứ tự, người trình bày, bước và toàn bộ thời lượng tính bằng giây.
*/
export type ClipId = 'C0' | `A${1|2|3|4|5}` | `B${1|2|3|4|5|6}`
type Step = { seconds: number; clip?: ClipId; intro?: number }
type Slide = {
  title: string
  speaker: 'Khoa' | 'Huy' | 'Quân' | 'Thiện' | 'Cả nhóm'
  steps: Step[]
  theme?: 'cover' | 'blue'
  short?: boolean
}

const steps = (...times: number[]): Step[] => times.map(seconds => ({ seconds }))
export const slides: Slide[] = [
  { title: 'Hệ thống quản lý đặt vé sự kiện thể thao', speaker: 'Khoa', theme: 'cover',
    steps: [{ seconds: 15, clip: 'C0' }] },
  { title: 'Vé có hạn, người giữ vé có thời hạn', speaker: 'Khoa', steps: steps(15, 12, 18) },
  { title: 'Mỗi yêu cầu cần một kiểu truy cập khác nhau', speaker: 'Huy', steps: steps(15, 15, 20) },
  { title: 'Tra mã không phụ thuộc vào độ dài lịch sử', speaker: 'Huy', steps: steps(18, 15, 12) },
  { title: 'Lượt hết hạn sớm nhất luôn nằm ở đỉnh', speaker: 'Khoa', steps: steps(12, 18, 20) },
  { title: 'Mỗi khu một hàng, ai đến trước được cấp trước', speaker: 'Quân', steps: steps(12, 16, 12) },
  { title: 'Hủy nhanh hơn hay xem hạn đều hơn?', speaker: 'Thiện', steps: steps(15, 25, 15) },
  { title: 'Một lệnh hủy đi qua ba tầng', speaker: 'Thiện', steps: steps(10, 20, 10) },
  { title: 'Demo 1: giữ vé và tra mã', speaker: 'Khoa', theme: 'blue', short: true, steps: [
    { clip: 'A1', intro: 6, seconds: 8 }, { clip: 'A2', seconds: 9 },
    { clip: 'A3', seconds: 8 }, { clip: 'A4', seconds: 10 }, { clip: 'A5', seconds: 9 },
  ] },
  { title: 'Demo 2: chờ, hủy, hết hạn', speaker: 'Quân', theme: 'blue', short: true, steps: [
    { clip: 'B1', intro: 6, seconds: 10 }, { clip: 'B2', seconds: 10 },
    { clip: 'B3', seconds: 12 }, { clip: 'B4', seconds: 10 },
    { clip: 'B5', seconds: 14 }, { clip: 'B6', seconds: 8 },
  ] },
  { title: 'Dữ liệu gấp 10, quét chậm hẳn, tra cứu vẫn nhanh',
    speaker: 'Huy', short: true, steps: steps(18, 18, 14) },
  { title: 'Lựa chọn này hết đúng khi nào?', speaker: 'Cả nhóm', theme: 'blue', steps: steps(24) },
  { title: 'Cảm ơn thầy và các bạn', speaker: 'Quân', theme: 'blue', steps: steps(6) },
]

// Chỉ số công khai bắt đầu từ 1. Camera vào trước khi chạy clip đầu, cùng một lần bấm.
export const cues = slides.flatMap((slide, i) => slide.steps.map((step, j) => ({
  ...step, slide, page: i + 1, step: j + 1, hash: `#/${i + 1}/${j + 1}`,
  duration: step.seconds + (step.intro ?? 0),
})))
export type Cue = typeof cues[number]
export const shortStart = cues.findIndex(cue => cue.slide.short)
export const shortEnd = cues.findLastIndex(cue => cue.slide.short)
export const total = (items: Cue[]) => items.reduce((sum, item) => sum + item.duration, 0)
