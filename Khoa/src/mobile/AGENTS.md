# App iPhone đặt vé

Đọc [hướng dẫn gốc](../../../AGENTS.md) và hợp đồng HTTP trước khi sửa.

- App dùng **Expo SDK 58** vì Expo Go trên App Store chỉ mở được một bản SDK. Chỉ thêm gói có sẵn trong Expo Go, cài bằng `npx expo install`.
- `src/app/` chỉ chứa màn hình. `src/ui/` chứa giao diện dùng lại. `src/core/` gọi API, lưu vé và giữ trạng thái, không nhập gì từ `src/ui/`.
- App không tự tính sức chứa, hạn giữ hay hàng chờ. Mọi số liệu đọc từ lõi C++.
- Màu, cỡ chữ và khoảng cách lấy từ `src/ui/theme.ts`. Chế độ tối theo máy cho tới khi người dùng gạt trong Cài đặt.
- Trợ lý vé là bong bóng nổi `src/ui/advisor-bubble.tsx`, đặt ở khung ngoài nên có ở mọi màn, không có đường dẫn riêng.

## Phần lõi mà giao diện dùng

Mọi thứ nhập từ `@/core`. Kiểu `Hold`, `Release`, `Inventory`, `Overview`, `AdvisorResult`, `SeatOffer`, `Match` giống bản web.

| Hàm | Trả về |
| --- | --- |
| `CoreProvider` | Bọc ngoài toàn app. Khôi phục vé đã lưu, hỏi máy chủ định kỳ khi app đang mở, ngừng khi vào nền. |
| `useInventory()` | `{ data: Inventory \| null, error, loading, refresh }` |
| `useOverview()` | `{ data: { overview: Overview, receivedAt } \| null, error, loading, refresh }` |
| `useStadium()` | `{ data: { geometry, offers: SeatOffer[] } \| null, error, loading, refresh }` |
| `useMatches()` | `{ data: Match[] \| null, error, loading, refresh }` |
| `useMyTickets()` | `{ tickets: OwnedTicket[], ready, error, refresh }`, mới nhất đứng trước |
| `useTicket(holdId)` | `{ ticket: OwnedTicket \| null, missing, error, loading, refresh }`, dùng cả cho vé không thuộc máy này |
| `useTicketActions()` | `{ pending, error, clearError, hold(sectionId), joinWaitlist(sectionId), confirm(holdId, token?), cancel(holdId, token?) }`. Hai hàm đầu trả `Hold \| null`, `confirm` trả `Hold \| null`, `cancel` trả `Release \| null`. `null` là thất bại, lý do nằm ở `error`. |
| `useAdvisor()` | `{ messages, busy, send(text), stop(), createSupport(messageId), clear() }` |
| `useCountdown(deadline)` | Số giây còn lại, `null` khi không có hạn |
| `usePromotion()` | `{ hold: Hold \| null, dismiss }`, lượt chờ vừa được cấp vé |
| `useOutcomes()` | `{ outcomes: Outcome[], dismiss }`, các vé vừa xác nhận, hủy hoặc hết hạn, `OutcomeDialog` hiện lần lượt |
| `useNotices()` | `{ notices, unread, markSeen }`, nhật ký 20 thay đổi gần nhất của vé trên máy, hiện ở nút chuông và màn `/notifications` |
| `serverUrl`, `useConnection()` | Địa chỉ API đang dùng; `{ state: 'checking' \| 'online' \| 'offline', check }` |

`error` là `{ code: string, message: string } | null`, `message` là câu tiếng Việt hiện thẳng cho người dùng. `OwnedTicket` là `{ hold: Hold, deadline: number | null, owned: boolean, promoted: boolean }`, `deadline` tính theo đồng hồ của máy.

## Kiểm tra

Trong thư mục này: `npm ci`, `npm run typecheck`, `npm test`, `npm run build:ios`. Chạy cùng backend thật bằng `npm run app` ở gốc repo.
