# Kiểm thử của D

[Không gian D](../README.md) · [Mã nguồn D](../src/backend/README.md) · [Kiểm thử tích hợp](../../tests/README.md)

D giữ test hàng chờ và xử lý lệnh. C duyệt.

- `test_wait_queue.cpp` — FIFO theo khu, gỡ giữa hàng, `pop_next` rỗng, `replace` từ snapshot.
- Ca hủy/hết hạn/cấp lại nằm ở [`tests/test_waitlist_release.cpp`](../../tests/test_waitlist_release.cpp) với [`waitlist_fixture.json`](../../tests/waitlist_fixture.json).

```sh
cmake -S . -B build -DTICKETING_BUILD_HTTP=OFF
cmake --build build --target test_wait_queue test_waitlist_release
ctest --test-dir build -R "wait_queue|waitlist_release" --output-on-failure
```
