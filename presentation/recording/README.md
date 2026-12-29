<!--
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Cách quay lại và nghiệm thu clip phần C.
-->

# Quay demo phần C

Chạy từ gốc repo với Node 22, Chromium của Playwright, các phụ thuộc frontend và FastAPI đã cài, cùng bản Crow tại `build/local/ticket_http` do quy trình `scripts/demo.py` chuẩn bị.

```sh
node presentation/recording/record.mjs
node presentation/recording/record.mjs --only A
node presentation/recording/record.mjs --only B
```

Lệnh đầy đủ quay C0, A1–A5 và B1–B6. Mỗi lệnh `--only` cập nhật đúng nhóm được chọn trong manifest. FFmpeg dùng đường dẫn cố định của máy quay. Bản nguồn SQLite được chép từ `src/backend/.local/worldcup.sqlite`. Crow lưu lượt vé trong snapshot mới ở thư mục tạm cho từng kịch bản. API chạy trên dữ liệu thật của bản sao và đồng hồ giữ vé chạy theo `TICKET_CLOCK_MS=6000`.

Kịch bản kiểm trạng thái qua API trong khi quay và tạo MP4, poster khung cuối và `clips.json` cho nhóm ghép deck trong `presentation/public/clips/`. FFmpeg giải mã lại mỗi MP4 trước khi xuất. Ảnh kiểm đầu, giữa và cuối nằm tại `/tmp/claude-1000/s/823264062378/scratchpad/raw/check`, lần lượt mang hậu tố `-1.jpg`, `-2.jpg` và `-3.jpg`. Thư mục tạm của lượt quay được dọn khi lệnh kết thúc.

Phần C do Khoa phụ trách và bàn giao cho nhóm ghép deck. Codex hỗ trợ viết kịch bản và kiểm bằng Crow, FastAPI, Vite, FFmpeg và ảnh trích từ MP4.
