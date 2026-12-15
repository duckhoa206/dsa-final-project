/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 15/12/2026
Nội dung: Theo dõi lượt giữ vé sắp hết hạn
*/

#include "expiry_index.hpp"

void ExpiryIndex::swap_nodes(std::size_t first, std::size_t second) {
    std::swap(heap_[first], heap_[second]);
    positions_.at(heap_[first].second) = first;
    positions_.at(heap_[second].second) = second;
}

void ExpiryIndex::sift_up(std::size_t child) {
    while (child > 0) {
        const auto parent = (child - 1) / 2;
        if (heap_[parent] <= heap_[child]) break;
        swap_nodes(parent, child);
        child = parent;
    }
}

void ExpiryIndex::sift_down(std::size_t parent) {
    while (parent < heap_.size() / 2) {
        const auto left = 2 * parent + 1;
        const auto right = left + 1;
        const auto child = right < heap_.size() && heap_[right] < heap_[left] ? right : left;
        if (heap_[parent] <= heap_[child]) break;
        swap_nodes(parent, child);
        parent = child;
    }
}

void ExpiryIndex::add(HoldId id, Minute expires_at) {
    const auto [position, inserted] = positions_.emplace(id, heap_.size());
    if (!inserted) return;

    try {
        heap_.emplace_back(expires_at, id);
    } catch (...) {
        positions_.erase(position);
        throw;
    }

    sift_up(heap_.size() - 1);
}

std::optional<ExpiryIndex::Entry> ExpiryIndex::peek() const {
    if (heap_.empty()) return std::nullopt;
    return heap_.front();
}

bool ExpiryIndex::remove(HoldId id) {
    const auto found = positions_.find(id);
    if (found == positions_.end()) return false;

    const auto index = found->second;
    const auto last = heap_.size() - 1;
    if (index != last) swap_nodes(index, last);
    heap_.pop_back();
    positions_.erase(found);

    if (index == last) return true;
    if (index > 0 && heap_[index] < heap_[(index - 1) / 2]) {
        sift_up(index);
    } else {
        sift_down(index);
    }
    return true;
}

std::vector<HoldId> ExpiryIndex::pop_due(Minute to_minute) {
    std::vector<HoldId> due;
    while (const auto next = peek()) {
        if (next->first > to_minute) break;
        due.push_back(next->second);
        remove(next->second);
    }
    return due;
}
