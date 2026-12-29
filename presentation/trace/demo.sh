#!/usr/bin/env bash
# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 29/12/2026
# Nội dung: Chạy hai kịch bản trên lõi C++17, chỉ thay JSON sau khi kiểm tra xong.
set -euo pipefail
deck=$(cd "$(dirname "$0")/.." && pwd)
cd "$deck/.."
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
hash=Huy/src/backend/tra_ma
expiry=Khoa/src/backend/theo_doi_han
queue=Quân/src/backend/hang_cho
rules=Thiện/src/backend/nha_ve
flags=(-std=c++17 -Wall -Wextra -Wpedantic -Isrc/backend -I"$hash" -I"$expiry" -I"$queue" -I"$rules")
# Chỉ chương trình quan sát cần đọc các ô băm và mảng heap nội bộ.
"${CXX:-c++}" "${flags[@]}" -fno-access-control -c "$deck/trace/demo_trace.cpp" -o "$work/demo.o"
"${CXX:-c++}" "${flags[@]}" "$work/demo.o" src/backend/ticket_service.cpp \
    "$hash/hold_index.cpp" "$expiry/expiry_index.cpp" "$queue/wait_queue.cpp" "$rules/hold_rules.cpp" -o "$work/demo"
"$work/demo" > "$work/demo.json"
mkdir -p "$deck/public/trace"
mv "$work/demo.json" "$deck/public/trace/demo.json"
