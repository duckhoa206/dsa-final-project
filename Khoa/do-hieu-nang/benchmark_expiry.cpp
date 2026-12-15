/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 15/12/2026
Nội dung: Đo tốc độ xem lượt giữ vé sắp hết hạn
*/

#include "expiry_index.hpp"

#include <algorithm>
#include <chrono>
#include <cstdlib>
#include <iostream>
#include <random>

namespace {
constexpr unsigned seed = 230179;
constexpr int query_count = 2000;
constexpr int repetitions = 7;
constexpr int state_count = 16;

struct State {
    ExpiryIndex index;
    std::vector<ExpiryIndex::Entry> held;
};

std::optional<ExpiryIndex::Entry> scan(const State& state) {
    const auto earliest = std::min_element(state.held.begin(), state.held.end());
    if (earliest == state.held.end()) return std::nullopt;
    return *earliest;
}

template<class Query>
void measure(const std::vector<State>& states, const std::vector<std::size_t>& queries,
             Query query, int records, int repetition, const char* method,
             std::size_t candidates_per_query) {
    HoldId checksum = 0;
    const auto start = std::chrono::steady_clock::now();
    for (auto index : queries) {
        const auto earliest = query(states[index]);
        if (earliest) checksum += earliest->second;
    }
    const auto elapsed = std::chrono::steady_clock::now() - start;

    std::cout << records << ',' << states.front().held.size() << ','
              << repetition << ',' << method << ',' << queries.size() << ','
              << std::chrono::duration_cast<std::chrono::nanoseconds>(elapsed).count()
              << ',' << candidates_per_query * queries.size() << ',' << checksum << '\n';
}

bool benchmark(int records) {
    std::mt19937 random(seed);
    std::vector<State> states(state_count);
    for (auto& state : states) {
        // Cùng quy tắc chọn khoảng 10% HELD như MC1. Các lượt lịch sử
        // không tham gia phép đo tìm hạn trên tập HELD.
        for (HoldId id = 1; id <= records; ++id) {
            if ((id / 2) % 10 != 0) continue;
            const Minute expiry = 10 + random() % 300;
            state.held.emplace_back(expiry, id);
            state.index.add(id, expiry);
        }
    }

    std::vector<std::size_t> queries(query_count);
    for (auto& index : queries) index = random() % states.size();
    const auto heap = [](const State& state) { return state.index.peek(); };
    for (auto index : queries) {
        if (heap(states[index]) != scan(states[index])) return false;
    }

    const auto measure_heap = [&](int repetition) {
        measure(states, queries, heap, records, repetition, "heap", 1);
    };
    const auto measure_scan = [&](int repetition) {
        measure(states, queries, scan, records, repetition, "scan", states.front().held.size());
    };
    for (int repetition = 1; repetition <= repetitions; ++repetition) {
        if (repetition % 2 == 1) {
            measure_heap(repetition);
            measure_scan(repetition);
        } else {
            measure_scan(repetition);
            measure_heap(repetition);
        }
    }
    return true;
}
}

int main() {
    std::cout << "records,held,repetition,method,queries,ns,candidates,checksum\n";
    for (int records : {10000, 100000}) {
        if (!benchmark(records)) {
            std::cerr << "Heap và quét trả kết quả khác nhau tại N=" << records << '\n';
            return EXIT_FAILURE;
        }
    }
    return EXIT_SUCCESS;
}
