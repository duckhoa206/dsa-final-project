#include "hold_index.hpp"

#include <utility>

std::size_t HoldIndex::bucket_for(HoldId id, std::size_t count) noexcept {
    // MurmurHash3 64-bit finalizer mixes the high and low bits of the ticket ID.
    auto bits = static_cast<std::uint64_t>(id);
    bits ^= bits >> 33;
    bits *= 0xff51afd7ed558ccdULL;
    bits ^= bits >> 33;
    bits *= 0xc4ceb9fe1a85ec53ULL;
    bits ^= bits >> 33;
    return static_cast<std::size_t>(bits % count);
}

std::optional<Hold> HoldIndex::get(HoldId id) const {
    std::size_t visited;
    return get(id, visited);
}

std::optional<Hold> HoldIndex::get(HoldId id, std::size_t& visited) const {
    visited = 0;
    for (const auto& hold : buckets_[bucket_for(id, buckets_.size())]) {
        ++visited;
        if (hold.hold_id == id) return hold;
    }
    return std::nullopt;
}

void HoldIndex::put(const Hold& hold) {
    for (auto& entry : buckets_[bucket_for(hold.hold_id, buckets_.size())]) {
        if (entry.hold_id == hold.hold_id) {
            Hold replacement = hold;
            entry = std::move(replacement);
            return;
        }
    }

    if (size_ >= buckets_.size() - buckets_.size() / 4) {
        std::vector<Bucket> expanded(buckets_.size() * 2);
        for (auto& bucket : buckets_) {
            while (!bucket.empty()) {
                auto& destination = expanded[bucket_for(bucket.front().hold_id, expanded.size())];
                destination.splice(destination.end(), bucket, bucket.begin());
            }
        }
        buckets_.swap(expanded);
    }

    buckets_[bucket_for(hold.hold_id, buckets_.size())].push_back(hold);
    ++size_;
}

std::vector<Hold> HoldIndex::records() const {
    std::vector<Hold> result;
    result.reserve(size_);
    for (const auto& bucket : buckets_) {
        result.insert(result.end(), bucket.begin(), bucket.end());
    }
    return result;
}

void HoldIndex::erase(HoldId id) noexcept {
    auto& bucket = buckets_[bucket_for(id, buckets_.size())];
    for (auto entry = bucket.begin(); entry != bucket.end(); ++entry) {
        if (entry->hold_id == id) {
            bucket.erase(entry);
            --size_;
            return;
        }
    }
}
