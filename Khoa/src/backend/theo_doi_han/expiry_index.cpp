/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 14/12/2026
Nội dung: Luồng giữ vé trực tiếp cho đồ án Cấu trúc dữ liệu và Giải thuật
*/

#include "expiry_index.hpp"

void ExpiryIndex::add(HoldId id, Minute expires_at) {
    const auto [position, inserted] = ids_.insert(id);
    if (!inserted) return;

    try {
        heap_.emplace_back(expires_at, id);
    } catch (...) {
        ids_.erase(position);
        throw;
    }

    for (auto child = heap_.size() - 1; child > 0;) {
        const auto parent = (child - 1) / 2;
        if (heap_[parent] <= heap_[child]) break;
        std::swap(heap_[parent], heap_[child]);
        child = parent;
    }
}

std::optional<ExpiryIndex::Entry> ExpiryIndex::peek() const {
    if (heap_.empty()) return std::nullopt;
    return heap_.front();
}
