#include "hold_index.hpp"

#include <cstdlib>
#include <iostream>

#define CHECK(condition) do { \
    if (!(condition)) { \
        std::cerr << "Line " << __LINE__ << ": " << #condition << '\n'; \
        return EXIT_FAILURE; \
    } \
} while (false)

int main() {
    HoldIndex index;
    std::size_t visited = 0;
    CHECK(!index.get(1, visited) && visited == 0);

    // IDs 1, 14 and 27 hash to the same initial bucket. At 32 buckets, 14 splits off.
    index.put({1, "A", "first", 0, 5, HoldStatus::HELD});
    index.put({14, "B", "second", 0, 5, HoldStatus::HELD});
    const auto first = index.get(1, visited);
    CHECK(first && first->customer_id == "first" && visited == 1);
    const auto second = index.get(14, visited);
    CHECK(second && second->customer_id == "second" && visited == 2);
    CHECK(!index.get(27, visited) && visited == 2);
    index.erase(1);
    index.erase(1);
    CHECK(!index.get(1, visited) && visited == 1);
    CHECK(index.get(14, visited) && visited == 1);

    index = HoldIndex{};
    index.put({1, "A", "first", 0, 5, HoldStatus::HELD});
    index.put({14, "B", "second", 0, 5, HoldStatus::HELD});
    for (HoldId id = 2; id <= 11; ++id) {
        index.put({id, "A", "other", 0, 5, HoldStatus::EXPIRED});
    }
    CHECK(index.records().size() == 12);
    index.put({1, "A", "first", 0, 5, HoldStatus::CONFIRMED});
    CHECK(index.get(14, visited) && visited == 2);

    index.put({12, "A", "last", 0, 5, HoldStatus::CANCELLED});
    CHECK(index.get(14, visited) && visited == 1);
    CHECK(index.get(1).value().status == HoldStatus::CONFIRMED);
    CHECK(index.get(12).value().status == HoldStatus::CANCELLED);
    CHECK(index.records().size() == 13);
    for (HoldId id = 2; id <= 11; ++id) {
        CHECK(index.get(id).value().status == HoldStatus::EXPIRED);
    }
}
