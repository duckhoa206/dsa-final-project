# Kế hoạch app iPhone đặt vé

Lập ngày 29/12/2026. Trạng thái: **đã xong phần làm trên máy tính, chờ mở thử trên iPhone thật**. Kết quả ở [mục 9](#9-tiến-độ).

**Mục tiêu:** app iPhone đặt vé chạy bằng Expo, dùng chung backend với web. Giữ một vé trên điện thoại thì web thấy ngay vé đó, vì cả hai cùng gọi một lõi C++.

## 1. Quyết định chính

| Việc | Chọn | Lý do |
| --- | --- | --- |
| Nền tảng | **Expo SDK 58**, React Native 0.88, TypeScript | Expo Go trên App Store chỉ mở được đúng một bản SDK. Ngày 29/12/2026 App Store có bản 58.0.10. |
| Cách mở trên máy thật | **Expo Go**, quét mã QR | Không cần máy Mac, Xcode hay tài khoản Apple trả phí. |
| Vị trí mã | `Khoa/src/mobile/` | Cạnh frontend web, cùng người phụ trách. |
| Backend | Giữ nguyên Crow và FastAPI, **không thêm route** | API hiện có đã đủ cho giữ, chờ, xác nhận, hủy, tra mã. |
| Đường tới API | `/api` đi chung cổng với Expo, Expo chuyển tiếp về FastAPI | Điện thoại chỉ cần thấy một cổng. FastAPI vẫn chỉ nghe trong máy. |
| Điều hướng | Expo Router, thanh tab và tiêu đề gốc của iOS | Đúng cảm giác iPhone, tự né tai thỏ và thanh Home. |
| Lưu trên máy | Mã bí mật của vé trong Keychain (`expo-secure-store`), danh sách vé trong `expo-sqlite/kv-store` | Mã bí mật cho phép hủy và xác nhận vé nên không để chung chỗ với dữ liệu thường. |

**Rủi ro lớn nhất:** đầu tháng 1/2027 Expo dự kiến đưa bản SDK 59 lên App Store. Khi đó Expo Go trên App Store không mở được app SDK 58 nữa. Trước ngày chấm **không cập nhật Expo Go trên điện thoại**. Nếu lỡ cập nhật thì nâng app theo [mục 8](#8-rủi-ro).

## 2. Kiến trúc

```
iPhone (Expo Go) ──► Expo dev server :8081 ──/api──► FastAPI :8000 ──► Crow ──► TicketService
Web (trình duyệt) ─► Vite :5174 ───────────/api──►      (cùng một phiên)
```

- App không chứa nghiệp vụ. Sức chứa, hạn giữ, hàng chờ và trạng thái luôn đọc từ lõi.
- `EXPO_PUBLIC_API_URL` thay địa chỉ API khi có máy chủ thật sau này.
- Đồng hồ đếm ngược tính từ `remaining_ms` lúc nhận phản hồi, nên điện thoại lệch giờ vẫn đúng.
- App vào nền thì ngừng hỏi máy chủ, quay lại thì tải mới ngay.

```
Khoa/src/mobile/
├── src/app/         màn hình và điều hướng (Expo Router)
├── src/core/        gọi API, lưu vé, luồng giữ vé, không dính giao diện
├── src/ui/          màu, chữ, nút, tấm vé, sơ đồ sân
├── assets/          biểu tượng app
└── __tests__/       kiểm thử lõi và từng màn hình ở chế độ iOS
```

## 3. Màn hình

Bốn tab ở cạnh dưới, theo thứ tự dùng nhiều nhất. Trợ lý là màn riêng mở từ Trang chủ, vì ô nhập ở cạnh dưới sẽ vướng thanh tab khi bàn phím hiện lên.

| Tab | Có gì | API |
| --- | --- | --- |
| **Trang chủ** | Trận chung kết, vé đang giữ kèm đếm ngược, số vé theo trạng thái, hoạt động gần đây | `overview`, `holds/{id}` |
| **Đặt vé** | Sơ đồ sân chụm để phóng to, danh sách vé, lọc theo tầng, xếp theo giá | `sections`, `catalog/stadiums/metlife` |
| **Vé của tôi** | Vé đã tạo trên máy này, tra vé theo mã | `holds/{id}` |
| **Lịch đấu** | 104 trận, lọc theo vòng, tìm đội hoặc sân | `catalog/matches` |

Màn hình mở thêm:

- **Trợ lý vé:** hỏi đáp về vé, bấm vào khu được gợi ý để mở (`advisor`, `support/tickets`).
- **Chi tiết khu:** vị trí trên sân, giá, số vé còn. Còn vé thì có nút **Giữ vé**, hết vé thì có **Đăng ký chờ**.
- **Chi tiết vé:** tấm vé có cuống, đếm ngược, **Xác nhận vé**, **Hủy giữ vé**. Hủy phải bấm xác nhận lần hai.
- **Cài đặt:** địa chỉ máy chủ, trạng thái kết nối, sáng/tối theo máy.

**Khác web một điểm:** web giữ ghế ngay khi chạm. Trên điện thoại dễ chạm nhầm nên phải bấm nút **Giữ vé**.

## 4. Thiết kế

Cùng nhận diện với web, nhưng dùng cách bố trí của iPhone thay vì thu nhỏ trang web.

- **Màu:** cam `#F77A0B` cho nút chính và cuống vé, xanh sân `#0F3D2E` cho dải trận đấu và vé đã xác nhận, nền `#F3F5F7`. Có bộ màu tối.
- **Chữ:** Be Vietnam Pro, 400/600/700. Năm cỡ 13, 16, 18, 24, 40.
- **Điểm nhấn duy nhất là tấm vé** có khía và đường xé. Mọi lượt đang mở đều hiện bằng tấm vé này.
- **Chuyển động:** vé trượt nhẹ khi vừa cấp, cuống giật nhẹ khi xác nhận. Tắt khi máy bật giảm chuyển động.
- **Rung nhẹ** khi giữ, xác nhận, hủy thành công và khi có lỗi.
- **Vùng chạm** tối thiểu 44 × 44. Chữ phóng to theo cài đặt máy mà không vỡ khung.

**Không được tràn:** mọi màn hình cuộn được, chữ dài xuống dòng, không có thành phần nào rộng hơn màn hình. Kiểm ở ba cỡ: 375 × 667 (iPhone SE), 393 × 852 (iPhone 16), 440 × 956 (bản Pro Max).

## 5. Trạng thái phải xử lý

| Tình huống | App làm gì |
| --- | --- |
| Đang tải lần đầu | Khung chờ, không hiện "chưa có vé" khi chưa biết |
| Mất mạng, máy chủ tắt | Báo lỗi và nút thử lại, giữ số liệu cũ kèm ghi chú chưa cập nhật |
| Người khác vừa giữ mất vé (`SECTION_FULL`) | Báo hết vé, chuyển nút thành **Đăng ký chờ** |
| Vé vừa trống lúc bấm chờ (`SECTION_HAS_SPACE`) | Báo vừa có vé, chuyển nút thành **Giữ vé** |
| Hết hạn đúng lúc bấm xác nhận (`HOLD_EXPIRED`) | Đọc lại vé, hiện "Đã hết hạn" |
| Đang chờ thì được cấp vé | Tấm vé đổi sang đang giữ, có thông báo trong app |
| Bấm hai lần liên tiếp | Chỉ gửi một yêu cầu |
| Mất phản hồi sau khi đã gửi lệnh giữ | Báo chưa rõ kết quả, không tự gửi lại |
| Máy chủ làm lại dữ liệu, mã cũ thuộc người khác | Đối chiếu mã khách rồi bỏ vé cũ khỏi máy |

## 6. Phân công

Claude điều phối, làm giao diện và nghiệm thu. "astra" là gpt-6.3-astra, "sol" là gpt-6.2-sol.

| Gói | Việc | Ai làm | Xong khi |
| --- | --- | --- | --- |
| A | `npm run setup`, `npm run demo` mở cả web và slide, `npm run app` mở thêm Expo, README, CI | sol | Clone sạch chạy được, web và slide ở hai cổng |
| B | `src/core/`: gọi API, lưu vé, luồng giữ vé, test | astra | Test đạt, có ca lỗi mạng và bấm hai lần |
| C | `src/ui/`, `src/app/`: toàn bộ giao diện | **Claude** | Không tràn ở ba cỡ màn hình, đủ bốn trạng thái |
| D | Rà mã và tìm lỗi độc lập sau khi ghép | astra | Mỗi lỗi có cách tái hiện |
| E | Chạy thật với lõi C++, nghiệm thu, ghi kết quả | **Claude** | Bảng ở mục 7 đạt |

A, B và C chạy song song vì không đụng file của nhau.

## 7. Nghiệm thu

| Kiểm gì | Cách kiểm |
| --- | --- |
| Kiểu dữ liệu và phiên bản thư viện | `npm run typecheck`, `npx expo-doctor` |
| Lõi app | Test tự động với máy chủ giả |
| Bản iOS dựng được | `expo export --platform ios` ra bytecode Hermes |
| Mã iOS vẽ được | Dựng từng màn hình bằng `jest-expo` ở chế độ iOS |
| Luồng thật | Playwright trên khung iPhone, đi qua FastAPI và lõi C++ thật |
| App và web cùng dữ liệu | Giữ ở app, web giảm số vé |
| Không tràn | Đo mọi thành phần ở ba cỡ màn hình, sáng và tối |
| **iPhone thật** | **Khoa quét mã QR** |

**Giả lập:** không dùng. Giả lập iPhone chỉ chạy trên macOS, máy này là Linux. Giả lập Android cần thêm vài GB RAM trong khi swap đã gần đầy, dễ làm treo việc Khoa đang chạy. Khung iPhone trên trình duyệt kiểm được bố cục và luồng, nhưng **không thay được** máy thật ở thanh tab, tiêu đề, rung và Keychain.

## 8. Rủi ro

| Rủi ro | Cách xử lý |
| --- | --- |
| Expo Go lên SDK 59 trước ngày chấm | Không cập nhật Expo Go. Nếu đã cập nhật: `npx expo install expo@^59 --fix` rồi chạy lại mục 7 |
| Expo Go đòi đăng nhập | Từ tháng 8/2026, iPhone thật và terminal phải đăng nhập **cùng một tài khoản Expo** |
| Tường lửa chặn điện thoại | Mở đúng một cổng cho mạng nhà, lệnh nằm trong README |
| Wi-Fi trường chặn máy trong mạng thấy nhau | Phát Wi-Fi từ điện thoại rồi cho laptop nối vào |
| Hết chỗ trên ổ `/home` | Cache npm để ngoài `/home`, chỉ cài gói thật sự dùng |

## 9. Tiến độ

Ghi lúc rạng sáng 30/12/2026.

| Gói | Trạng thái |
| --- | --- |
| A | Xong. Cài sạch, mở web và slide ở hai cổng, dừng bằng Ctrl+C hoặc đóng terminal đều nhả hết cổng |
| B | Xong. 32 ca kiểm thử lõi, đã chạy với FastAPI và Crow thật |
| C | Xong. Bốn tab, bốn màn mở thêm, sáng và tối |
| D | Xong. Rà ra 13 lỗi, đã sửa cả 13 |
| E | Xong, trừ iPhone thật |

| Đã kiểm | Kết quả |
| --- | --- |
| `npm run typecheck`, `npx expo-doctor` | Đạt, 20/20 mục |
| `npm test` | 46/46, gồm 14 ca dựng màn hình ở chế độ iOS |
| `expo export --platform ios` | Ra bytecode Hermes 4,3 MB |
| Luồng thật trên khung 375, 393 và 440 | 36/36 bước, không tràn |
| Cỡ chữ lớn nhất ở khung 375 | 12/12 bước, không tràn |
| Chụm, kéo, hết hạn, bị giành vé, mất mạng rồi nối lại | Đạt |
| Giữ vé qua cổng Expo, đọc lại ở web | Cùng một vé |
| `npm run test:fe` của web | 33/33 |
| **iPhone thật** | **Chưa kiểm** |

Các lỗi đáng nhớ đã sửa: lần bấm hủy thứ hai có thể hủy nhầm vé vừa thế chỗ, chạm đúp **Giữ vé** thành đăng ký chờ, máy có VPN thì mã QR trỏ sai địa chỉ, kho lưu lỗi một lần làm mất danh sách vé.

## 10. Làm sau

- Bảng xếp hạng và thống kê cầu thủ trên app.
- Thông báo đẩy khi được cấp vé. Phần này cần bản build riêng và tài khoản Apple.
- Máy chủ công khai để app chạy ngoài mạng nhà.
- Slide 1: thêm iPhone 3D nằm lệch bên phải, đè nhẹ lên laptop mà vẫn thấy màn hình và bàn phím. Video lấy từ khung iPhone ở mục 7.
