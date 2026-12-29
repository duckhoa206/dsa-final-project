#!/usr/bin/env bash
# Tác giả: Phạm Đức Khoa
# Id: 24149170
# Lần truy cập cuối: 29/12/2026
# Nội dung: Biên dịch trace trong thư mục tạm, chỉ xuất JSON khi đối chiếu thành công.

set -euo pipefail
deck=$(cd "$(dirname "$0")/.." && pwd)
root=$(dirname "$deck")
expiry="$root/Khoa/src/backend/theo_doi_han"
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT

"${CXX:-c++}" -std=c++17 -Wall -Wextra -Wpedantic -I"$root/src/backend" -I"$expiry" \
    "$deck/trace/heap_trace.cpp" "$expiry/expiry_index.cpp" -o "$work/heap_trace"
"$work/heap_trace" > "$work/heap.json"
mkdir -p "$deck/public/trace"
mv "$work/heap.json" "$deck/public/trace/heap.json"
