# App iPhone đặt vé

App đặt vé chung kết World Cup viết bằng **Expo SDK 58**, dùng chung backend với web. Giữ vé trên điện thoại thì web thấy ngay vé đó.

## Mở trên iPhone

1. Cài **Expo Go** từ App Store. Điện thoại và máy tính nối cùng một Wi-Fi.
2. Chạy `npm run setup` ở gốc repo nếu chưa chạy lần nào.
3. Trong thư mục này chạy `npx expo login`. Đăng nhập cùng tài khoản đó trong Expo Go. Từ tháng 8/2026 Expo Go trên iPhone thật [bắt buộc bước này](https://expo.dev/changelog/expo-go-57-login).
4. Ở gốc repo chạy `npm run app` rồi quét mã QR bằng camera iPhone. Bấm **Cho phép** khi iPhone hỏi quyền mạng cục bộ.

> Expo Go chỉ mở được một bản SDK. Nếu Expo Go đã lên SDK 59 thì app này báo không tương thích. Chạy `npx expo install expo@^59 --fix`, sau đó chạy lại phần kiểm tra bên dưới.

## Khi không mở được

| Hiện tượng | Cách xử lý |
| --- | --- |
| Quét mã xong đứng ở màn chờ hoặc báo hết thời gian | Tường lửa đang chặn. Chạy lệnh `sudo ufw allow …` mà `npm run app` in ra. |
| Vẫn không vào được ở Wi-Fi trường | Mạng chặn các máy thấy nhau. Phát Wi-Fi từ điện thoại rồi cho máy tính nối vào. |
| App mở được nhưng báo không kết nối được máy chủ | `npm run app` đã dừng. Chạy lại, rồi vào **Cài đặt**, bấm **Kiểm tra lại**. |
| Máy tính đổi mạng Wi-Fi | Dừng `npm run app`, chạy lại và quét mã mới. |

## Kiểm tra

Trong thư mục này:

```sh
npm run typecheck
npm test              # lõi app và từng màn hình ở chế độ iOS
npx expo-doctor       # phiên bản thư viện
npm run build:ios     # dựng thử bản iOS, kết quả ở dist/ios
```

Xem nhanh trên trình duyệt: chạy `npm run app` rồi mở `http://localhost:8081`. Bản trình duyệt dùng thanh tab riêng, còn iPhone dùng thanh tab gốc của iOS.

Kiến trúc, phạm vi và kết quả nghiệm thu ở [PLAN_APP.md](../../../PLAN_APP.md).
