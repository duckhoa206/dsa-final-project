/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Lưu phần ghi chú đã sửa trong trình duyệt, theo từng bước. Bước chưa sửa lấy lời gốc trong notes.ts.
*/
type Edits = Record<string, string>
const key = 'dsa-slide-notes-v1'
let edits: Edits = load()

function load(): Edits {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '{}')
    return Object.fromEntries(Object.entries(saved ?? {}).filter(([, text]) => typeof text === 'string'))
  } catch { return {} }
}

export const readEdits = () => edits

// Bỏ trống text để quay về lời gốc.
export function writeEdit(step: string, text?: string) {
  edits = { ...load(), [step]: text! }
  if (text === undefined) delete edits[step]
  try { localStorage.setItem(key, JSON.stringify(edits)) } catch { console.warn('Trình duyệt không cho lưu ghi chú.') }
  return edits
}
