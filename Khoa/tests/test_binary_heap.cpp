/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 15/12/2026
Nội dung: Kiểm thử heap theo dõi lượt giữ vé sắp hết hạn
*/

#include "expiry_index.hpp"

#include <algorithm>
#include <cstdlib>
#include <iostream>
#include <random>
#include <set>

#define CHECK(condition) do { \
    if (!(condition)) { \
        std::cerr << "Dòng " << __LINE__ << ": " << #condition << '\n'; \
        return EXIT_FAILURE; \
    } \
} while (false)

struct ExpiryIndexTestAccess {
    static bool valid(const ExpiryIndex& index) {
        if (index.heap_.size() != index.positions_.size()) return false;
        for (std::size_t i = 0; i < index.heap_.size(); ++i) {
            const auto found = index.positions_.find(index.heap_[i].second);
            if (found == index.positions_.end() || found->second != i) return false;
            if (i > 0 && index.heap_[(i - 1) / 2] > index.heap_[i]) return false;
        }
        return true;
    }
};

int main() {
    ExpiryIndex index;
    CHECK(!index.peek());
    CHECK(!index.remove(1));
    CHECK(index.pop_due(5).empty());

    index.add(10, 5);
    index.add(2, 5);
    index.add(2, 1);
    index.add(3, 8);
    CHECK(index.peek() == ExpiryIndex::Entry(5, 2));
    CHECK(index.pop_due(4).empty());
    CHECK((index.pop_due(5) == std::vector<HoldId>{2, 10}));
    CHECK(index.pop_due(5).empty());
    CHECK(index.remove(3));
    CHECK(!index.peek());
    CHECK(ExpiryIndexTestAccess::valid(index));

    // Gỡ ở giữa khiến phần tử cuối phải vun lên dưới một nhánh khác.
    for (HoldId id : {1, 5, 2, 6, 7, 3, 4}) index.add(id, id);
    CHECK(index.remove(7));
    CHECK(ExpiryIndexTestAccess::valid(index));
    CHECK(index.remove(1));
    CHECK(ExpiryIndexTestAccess::valid(index));
    CHECK((index.pop_due(9) == std::vector<HoldId>{2, 3, 4, 5, 6}));

    std::mt19937 random(230179);
    std::set<ExpiryIndex::Entry> reference;
    for (int step = 0; step < 5000; ++step) {
        const HoldId id = 1 + random() % 128;
        const Minute minute = random() % 40;
        const auto existing = std::find_if(reference.begin(), reference.end(),
            [id](const auto& entry) { return entry.second == id; });
        switch (random() % 5) {
            case 0:
            case 1:
            case 2:
                index.add(id, minute);
                if (existing == reference.end()) reference.emplace(minute, id);
                break;
            case 3:
                CHECK(index.remove(id) == (existing != reference.end()));
                if (existing != reference.end()) reference.erase(existing);
                break;
            default: {
                std::vector<HoldId> expected;
                while (!reference.empty() && reference.begin()->first <= minute) {
                    expected.push_back(reference.begin()->second);
                    reference.erase(reference.begin());
                }
                CHECK(index.pop_due(minute) == expected);
            }
        }
        CHECK(ExpiryIndexTestAccess::valid(index));
        if (reference.empty()) {
            CHECK(!index.peek());
        } else {
            CHECK(index.peek() == *reference.begin());
        }
    }
    return EXIT_SUCCESS;
}
