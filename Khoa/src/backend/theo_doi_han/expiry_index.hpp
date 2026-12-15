/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 15/12/2026
Nội dung: Theo dõi lượt giữ vé sắp hết hạn
*/

#pragma once

#include "hold.hpp"

#include <cstddef>
#include <unordered_map>
#include <utility>
#include <vector>

class ExpiryIndex {
public:
    using Entry = std::pair<Minute, HoldId>;

    void add(HoldId id, Minute expires_at);
    std::optional<Entry> peek() const;
    bool remove(HoldId id);
    std::vector<HoldId> pop_due(Minute to_minute);

private:
    friend struct ExpiryIndexTestAccess;

    void swap_nodes(std::size_t first, std::size_t second);
    void sift_up(std::size_t child);
    void sift_down(std::size_t parent);

    std::vector<Entry> heap_;
    std::unordered_map<HoldId, std::size_t> positions_;
};
