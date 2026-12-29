// Tác giả: Phạm Đức Khoa
// Id: 24149170
// Lần truy cập cuối: 29/12/2026
// Nội dung: Lưu vé trên trình duyệt, giữ mã bí mật riêng cho thẻ đang mở

export const read = async (key: string) => localStorage.getItem(key)
export const write = async (key: string, value: string) => localStorage.setItem(key, value)
export const getToken = async (id: number) => sessionStorage.getItem('ticket.' + id)
export const putToken = async (id: number, token: string) => sessionStorage.setItem('ticket.' + id, token)
export const dropToken = async (id: number) => sessionStorage.removeItem('ticket.' + id)
