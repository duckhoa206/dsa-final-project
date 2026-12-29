#!/usr/bin/env bash
# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 29/12/2026
# Nội dung: Dựng lại cả hai trace bằng bash presentation/trace/hash_queue.sh.
set -euo pipefail
deck=$(cd "$(dirname "$0")/.." && pwd)
cd "$deck/.."
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
hash=Huy/src/backend/tra_ma
queue=Quân/src/backend/hang_cho
rules=Thiện/src/backend/nha_ve
expiry=Khoa/src/backend/theo_doi_han
compiler=("${CXX:-c++}" -std=c++17 -Wall -Wextra -Wpedantic -Isrc/backend
          -I"$hash" -I"$queue" -I"$rules" -I"$expiry")

# Chỉ bỏ kiểm tra private khi biên dịch hai tệp quan sát, giữ nguyên mã lõi.
for name in hash queue; do
    "${compiler[@]}" -fno-access-control -c "presentation/trace/${name}_trace.cpp" -o "$work/$name.o"
done
"${compiler[@]}" -c "$hash/hold_index.cpp" -o "$work/index.o"
"${compiler[@]}" "$work/hash.o" "$work/index.o" -o "$work/hash"
"${compiler[@]}" "$work/queue.o" "$work/index.o" src/backend/ticket_service.cpp \
    "$expiry/expiry_index.cpp" "$queue/wait_queue.cpp" "$rules/hold_rules.cpp" -o "$work/queue"
"$work/hash" > "$work/hash.json"
"$work/queue" > "$work/queue.json"
mkdir -p "$deck/public/trace"
mv "$work/hash.json" "$work/queue.json" "$deck/public/trace/"
