#include "hold_index.hpp"

#include <chrono>
#include <cstdlib>
#include <iostream>
#include <random>
#include <tuple>

namespace {
constexpr unsigned seed = 230179;
constexpr int query_count = 2000;
constexpr int repetitions = 7;

std::optional<Hold> linear_lookup(const std::vector<Hold>& records, HoldId id, std::size_t& visited) {
    visited = 0;
    for (const auto& record : records) {
        ++visited;
        if (record.hold_id == id) return record;
    }
    return std::nullopt;
}

auto fields(const Hold& record) {
    return std::tie(record.hold_id, record.section_id, record.customer_id,
                    record.created_at, record.expires_at, record.status);
}

struct Sample {
    std::int64_t nanoseconds;
    std::size_t visited;
    HoldId checksum;
};

template<class Lookup>
Sample measure(const std::vector<HoldId>& queries, Lookup lookup) {
    const auto start = std::chrono::steady_clock::now();
    std::size_t total_visited = 0;
    HoldId checksum = 0;
    for (HoldId id : queries) {
        std::size_t visited;
        const auto result = lookup(id, visited);
        total_visited += visited;
        if (result) checksum += result->hold_id;
    }
    const auto elapsed = std::chrono::steady_clock::now() - start;
    return {std::chrono::duration_cast<std::chrono::nanoseconds>(elapsed).count(),
            total_visited, checksum};
}

bool benchmark(HoldId count) {
    std::mt19937 random(seed);
    HoldIndex index;
    std::vector<Hold> records;
    records.reserve(count);
    for (HoldId id = 1; id <= count; ++id) {
        const auto status = (id / 2) % 10 == 0 ? HoldStatus::HELD
            : (random() % 2 == 0 ? HoldStatus::CANCELLED : HoldStatus::EXPIRED);
        records.push_back({id, id % 2 == 0 ? "A" : "B", "guest-" + std::to_string(id),
                           0, status == HoldStatus::HELD ? 10 : 5, status});
        index.put(records.back());
    }

    std::vector<HoldId> queries;
    queries.reserve(query_count);
    for (int pair = 0; pair < query_count / 2; ++pair) {
        const HoldId hit = 1 + random() % count;
        const HoldId miss = count + 1 + random() % count;
        const bool hit_first = random() % 2 == 0;
        queries.push_back(hit_first ? hit : miss);
        queries.push_back(hit_first ? miss : hit);
    }
    const auto hash = [&](HoldId id, std::size_t& visited) { return index.get(id, visited); };
    const auto linear = [&](HoldId id, std::size_t& visited) {
        return linear_lookup(records, id, visited);
    };
    // Check the full records and warm both paths outside the measured batches.
    HoldId expected_checksum = 0;
    for (HoldId id : queries) {
        const auto hashed = index.get(id);
        std::size_t visited;
        const auto scanned = linear(id, visited);
        if (hashed.has_value() != scanned.has_value()) return false;
        if (hashed) {
            if (fields(*hashed) != fields(*scanned)) return false;
            expected_checksum += hashed->hold_id;
        }
    }

    for (int run = 1; run <= repetitions; ++run) {
        Sample hashed;
        Sample scanned;
        if (run % 2 == 1) {
            hashed = measure(queries, hash);
            scanned = measure(queries, linear);
        } else {
            scanned = measure(queries, linear);
            hashed = measure(queries, hash);
        }
        if (hashed.checksum != expected_checksum || scanned.checksum != expected_checksum) return false;
        std::cout << count << ',' << run << ',' << queries.size() << ','
                  << hashed.nanoseconds << ',' << scanned.nanoseconds << ','
                  << hashed.visited << ',' << scanned.visited << '\n';
    }
    return true;
}
}

int main() {
    std::cout << "records,run,queries,hash_ns,linear_ns,hash_nodes,linear_records\n";
    if (!benchmark(10000) || !benchmark(100000)) {
        std::cerr << "Lookup results differed between the table and the linear scan.\n";
        return EXIT_FAILURE;
    }
}
