#include "hold_index.hpp"

#include <functional>
#include <utility>

std::size_t HoldIndex::bucket_for(HoldId id, std::size_t count) {
    return std::hash<HoldId>{}(id) % count;
}

std::optional<Hold> HoldIndex::get(HoldId id) const {
    for (const auto& hold : buckets_[bucket_for(id, buckets_.size())]) {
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

    if (size_ == buckets_.size()) {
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
