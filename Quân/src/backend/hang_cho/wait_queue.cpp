/*
Tác giả: Nguyễn Hoàng Quân
Nội dung: Hàng chờ FIFO theo khu, gỡ O(1) theo mã
*/

#include "wait_queue.hpp"

#include <iterator>

WaitQueue::WaitQueue(const WaitQueue& other) {
    replace(other.snapshot());
}

WaitQueue& WaitQueue::operator=(const WaitQueue& other) {
    if (this != &other) replace(other.snapshot());
    return *this;
}

void WaitQueue::append(SectionQueue& queue, HoldId hold_id) {
    if (queue.at.count(hold_id)) return;
    queue.order.push_back(hold_id);
    try {
        queue.at.emplace(hold_id, std::prev(queue.order.end()));
    } catch (...) {
        queue.order.pop_back();
        throw;
    }
}

void WaitQueue::add(const std::string& section_id, HoldId hold_id) {
    append(sections_[section_id], hold_id);
}

bool WaitQueue::remove(const std::string& section_id, HoldId hold_id) {
    const auto section = sections_.find(section_id);
    if (section == sections_.end()) return false;
    auto found = section->second.at.find(hold_id);
    if (found == section->second.at.end()) return false;
    section->second.order.erase(found->second);
    section->second.at.erase(found);
    return true;
}

std::optional<HoldId> WaitQueue::pop_next(const std::string& section_id) {
    const auto section = sections_.find(section_id);
    if (section == sections_.end() || section->second.order.empty()) return std::nullopt;
    const HoldId id = section->second.order.front();
    section->second.at.erase(id);
    section->second.order.pop_front();
    return id;
}

std::map<std::string, std::vector<HoldId>> WaitQueue::snapshot() const {
    std::map<std::string, std::vector<HoldId>> result;
    for (const auto& [id, queue] : sections_) {
        result.emplace(id, std::vector<HoldId>(queue.order.begin(), queue.order.end()));
    }
    return result;
}

void WaitQueue::replace(const std::map<std::string, std::vector<HoldId>>& waitlists) {
    std::map<std::string, SectionQueue> rebuilt;
    for (const auto& [id, holds] : waitlists) {
        auto& queue = rebuilt[id];
        for (const auto hold_id : holds) append(queue, hold_id);
    }
    sections_ = std::move(rebuilt);
}
