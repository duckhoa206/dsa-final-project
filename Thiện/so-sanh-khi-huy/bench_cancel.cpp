/*
Tác giả: Nguyễn Ngọc Thiện
Id: 24126216
Lần truy cập cuối: 29/12/2026
Nội dung: So sánh gỡ ngay và xóa lười sau một đợt hủy (Phạm Đức Khoa nối vào lõi dùng chung)
*/

// eager: hủy xong gỡ ngay mã khỏi ExpiryIndex, heap có chỉ mục vị trí đang dùng trong lõi.
// lazy:  hủy chỉ đổi trạng thái trong HoldIndex, mục cũ nằm lại heap đến khi truy vấn mới dọn.
// Hai cách nhận cùng tập lượt giữ và cùng chuỗi hủy.

#include "expiry_index.hpp"
#include "hold_index.hpp"
#include "hold_rules.hpp"

#include <algorithm>
#include <chrono>
#include <cstdint>
#include <cstdlib>
#include <functional>
#include <iostream>
#include <limits>
#include <queue>
#include <random>
#include <vector>

namespace {
constexpr unsigned seed = 230179;
constexpr int repetitions = 7;
constexpr int state_count = 8;

using Entry = ExpiryIndex::Entry;
using Clock = std::chrono::steady_clock;

struct Eager {
    static constexpr const char* name = "eager";
    ExpiryIndex index;

    void add(const Entry& entry) { index.add(entry.second, entry.first); }
    void on_cancel(HoldId id) { index.remove(id); }
    std::optional<Entry> earliest(const HoldIndex&, std::size_t&) { return index.peek(); }
    std::vector<HoldId> drain(const HoldIndex&) {
        return index.pop_due(std::numeric_limits<Minute>::max());
    }
};

struct Lazy {
    static constexpr const char* name = "lazy";
    // Xóa lười không cần gỡ ở giữa nên heap này không phải trả chi phí giữ chỉ mục vị trí.
    std::priority_queue<Entry, std::vector<Entry>, std::greater<Entry>> heap;

    void add(const Entry& entry) { heap.push(entry); }
    void on_cancel(HoldId) {}
    std::optional<Entry> earliest(const HoldIndex& holds, std::size_t& stale) {
        while (!heap.empty()) {
            if (holds.get(heap.top().second)->status == HoldStatus::HELD) return heap.top();
            heap.pop();
            ++stale;
        }
        return std::nullopt;
    }
    std::vector<HoldId> drain(const HoldIndex& holds) {
        std::vector<HoldId> due;
        std::size_t stale = 0;
        while (const auto next = earliest(holds, stale)) {
            due.push_back(next->second);
            heap.pop();
        }
        return due;
    }
};

struct State {
    HoldIndex holds;
    std::vector<Entry> held;
    std::vector<HoldId> cancelled;
};

struct Result {
    std::int64_t cancel_ns = 0;
    std::int64_t first_query_ns = 0;
    std::int64_t drain_ns = 0;
    std::size_t stale = 0;
    std::vector<std::optional<Entry>> earliest;
    std::vector<std::vector<HoldId>> drained;

    bool same_answers(const Result& other) const {
        return earliest == other.earliest && drained == other.drained;
    }
};

std::int64_t elapsed_ns(Clock::time_point start) {
    return std::chrono::duration_cast<std::chrono::nanoseconds>(Clock::now() - start).count();
}

template<class Method>
Result run(std::vector<State>& states) {
    std::vector<Method> methods(states.size());
    std::vector<std::vector<Hold>> originals(states.size());
    for (std::size_t i = 0; i < states.size(); ++i) {
        for (const auto& entry : states[i].held) methods[i].add(entry);
        for (auto id : states[i].cancelled) originals[i].push_back(*states[i].holds.get(id));
    }

    Result result;
    result.earliest.resize(states.size());
    result.drained.resize(states.size());

    auto start = Clock::now();
    for (std::size_t i = 0; i < states.size(); ++i) {
        for (auto id : states[i].cancelled) {
            const auto closed = close_hold(*states[i].holds.get(id), 0, HoldStatus::CANCELLED);
            states[i].holds.put(*closed.value);
            methods[i].on_cancel(id);
        }
    }
    result.cancel_ns = elapsed_ns(start);

    start = Clock::now();
    for (std::size_t i = 0; i < states.size(); ++i) {
        result.earliest[i] = methods[i].earliest(states[i].holds, result.stale);
    }
    result.first_query_ns = elapsed_ns(start);

    start = Clock::now();
    for (std::size_t i = 0; i < states.size(); ++i) {
        result.drained[i] = methods[i].drain(states[i].holds);
    }
    result.drain_ns = elapsed_ns(start);

    // Trả trạng thái ban đầu để lần chạy sau dùng cùng dữ liệu.
    for (std::size_t i = 0; i < states.size(); ++i) {
        for (const auto& hold : originals[i]) states[i].holds.put(hold);
    }
    return result;
}

// Đáp án độc lập với cả hai heap: bỏ các lượt đã hủy rồi sắp theo (hạn, mã).
Result expected(const std::vector<State>& states) {
    Result result;
    for (const auto& state : states) {
        auto cancelled = state.cancelled;
        std::sort(cancelled.begin(), cancelled.end());
        std::vector<Entry> remaining;
        for (const auto& entry : state.held) {
            if (!std::binary_search(cancelled.begin(), cancelled.end(), entry.second)) {
                remaining.push_back(entry);
            }
        }
        std::sort(remaining.begin(), remaining.end());
        result.earliest.push_back(remaining.empty() ? std::nullopt : std::optional(remaining.front()));
        auto& ids = result.drained.emplace_back();
        for (const auto& entry : remaining) ids.push_back(entry.second);
    }
    return result;
}

struct Scenario {
    const char* name;
    int percent;
    bool soonest;
};

bool benchmark(int records) {
    std::mt19937 random(seed);
    std::vector<State> states(state_count);
    for (auto& state : states) {
        // Cùng quy tắc chọn khoảng 10% HELD và khoảng hạn 10–309 như MC1, MC2.
        for (HoldId id = 1; id <= records; ++id) {
            const Minute expiry = 10 + random() % 300;
            const bool held = (id / 2) % 10 == 0;
            state.holds.put({id, id % 2 ? "A" : "B", "khach-" + std::to_string(id), 0, expiry,
                             held ? HoldStatus::HELD : HoldStatus::EXPIRED});
            if (held) state.held.emplace_back(expiry, id);
        }
    }

    const Scenario scenarios[] = {
        {"random_10", 10, false},
        {"random_50", 50, false},
        {"random_90", 90, false},
        {"soonest_50", 50, true},
    };
    for (const auto& scenario : scenarios) {
        for (auto& state : states) {
            auto order = state.held;
            // Chọn lượt sắp hết hạn nhất, nhưng vẫn hủy theo thứ tự ngẫu nhiên.
            if (scenario.soonest) std::sort(order.begin(), order.end());
            else std::shuffle(order.begin(), order.end(), random);
            order.resize(order.size() * scenario.percent / 100);
            std::shuffle(order.begin(), order.end(), random);
            state.cancelled.clear();
            for (const auto& entry : order) state.cancelled.push_back(entry.second);
        }

        const auto answer = expected(states);
        if (!run<Eager>(states).same_answers(answer) || !run<Lazy>(states).same_answers(answer)) {
            return false;
        }

        bool matched = true;
        const auto measure = [&](int repetition, auto method) {
            using Method = decltype(method);
            const auto result = run<Method>(states);
            matched = matched && result.same_answers(answer);
            std::cout << records << ',' << states.front().held.size() << ',' << scenario.name << ','
                      << states.front().cancelled.size() << ',' << repetition << ',' << Method::name
                      << ',' << state_count << ',' << result.cancel_ns << ','
                      << result.first_query_ns << ',' << result.drain_ns << ',' << result.stale << '\n';
        };
        for (int repetition = 1; repetition <= repetitions; ++repetition) {
            if (repetition % 2 == 1) {
                measure(repetition, Eager{});
                measure(repetition, Lazy{});
            } else {
                measure(repetition, Lazy{});
                measure(repetition, Eager{});
            }
        }
        if (!matched) return false;
    }
    return true;
}
}

int main() {
    std::cout << "records,held,scenario,cancelled,repetition,method,states,"
                 "cancel_ns,first_query_ns,drain_ns,stale_removed\n";
    for (int records : {10000, 100000}) {
        if (!benchmark(records)) {
            std::cerr << "Hai cách trả kết quả khác đáp án tại N=" << records << '\n';
            return EXIT_FAILURE;
        }
    }
    return EXIT_SUCCESS;
}
