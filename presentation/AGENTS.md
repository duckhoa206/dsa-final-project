# Hướng dẫn phần slide

Slide báo cáo 13 trang, viết bằng React + Vite, ba chiều dùng Three.js. Chữ trên slide, chú thích và tài liệu viết bằng tiếng Việt. Mở bằng `npm run demo` ở gốc repo, hoặc `npm run dev` trong thư mục này. Kiểm bằng `npm run build`.

| Thư mục | Nội dung |
| --- | --- |
| `src/deck/`, `src/three/`, `src/slides/` | Khung deck, laptop và iPhone 3D, từng slide |

## iPhone ở bìa

`src/three/Phone.tsx` dựng máy bằng Three.js theo kích thước iPhone 16 Pro, không dùng tệp mô hình. Sửa vị trí và góc nghiêng ở `rest`, điểm bay vào ở `outside`.

## Laptop ở hai slide demo

Slide 9 đặt laptop bên trái, slide 10 đặt bên phải (`demo` và `demoRight` trong `src/three/Stage.tsx`). Chuyển qua lại giữa hai slide thì laptop và bảng lõi trượt đổi chỗ, chung nhịp `glide`.

## Mô hình laptop

`public/models/laptop.glb`, trục Y hướng lên, đơn vị mét, thân máy rộng khoảng 0,34, gốc tọa độ ở giữa đáy máy, mặt trước hướng +Z.

- Nút `Lid`: gốc nằm trên trục bản lề. File xuất ở tư thế **đóng** với `rotation.x = 0`; xoay quanh X cục bộ để mở. Góc mở đẹp ghi trong `public/models/laptop.json` là `{"openRotationX": <radian>, "screenAspect": 1.6}`.
- Mesh `Screen` là con của `Lid`: một mặt phẳng tỉ lệ 16:10, UV phủ đúng 0–1, không lật ngược hay gương khi nhìn từ phía người dùng, vật liệu tên `ScreenMaterial`.

## Dữ liệu heap

`public/trace/heap.json`: `{"frames":[{"op":"start|find|swap|pop_back|sift|peek|pop","heap":[[hạn,mã],...],"active":[mã,...],"note":"câu ngắn"}]}`. Trạng thái do `ExpiryIndex` thật tạo ra.

## Clip

`public/clips/clips.json`: `{"clips":[{"id":"A1","src":"/clips/A1.mp4","poster":"/clips/A1.jpg","duration":8.0,"caption":"câu ngắn"}]}`. Mã clip là `C0` (laptop ở bìa), `P0` (iPhone ở bìa), `A1`–`A5`, `B1`–`B6`. MP4 H.264 yuv420p 1920×1200 (`P0` là 786×1704) 30 khung/giây, không tiếng, `+faststart`. Poster là **khung hình cuối**.

## Mỗi slide một file

Mỗi file trong `src/slides/` `export default` một component nhận `{ step, reduced }`, vẽ phần thân dưới tiêu đề, CSS riêng dùng tiền tố lớp `.sxx-`. Vùng dùng được: x từ 80 đến 1840, y từ 290 đến 1000. Component giữ nguyên khi đổi bước, nên phải hiện đúng khi nhảy thẳng tới bước bất kỳ và khi lùi. GSAP dùng `globalTimeline` mặc định để phím `P` dừng được.
