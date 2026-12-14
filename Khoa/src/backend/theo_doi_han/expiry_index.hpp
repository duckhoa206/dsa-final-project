/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 14/12/2026
Nội dung: Luồng giữ vé trực tiếp cho đồ án Cấu trúc dữ liệu và Giải thuật
*/

#pragma once

#include "hold.hpp"

#include <utility>
#include <unordered_set>
#include <vector>

class ExpiryIndex {
public:
    using Entry = std::pair<Minute, HoldId>;

    void add(HoldId id, Minute expires_at);
    std::optional<Entry> peek() const;

private:
    std::vector<Entry> heap_;
    std::unordered_set<HoldId> ids_;
};
