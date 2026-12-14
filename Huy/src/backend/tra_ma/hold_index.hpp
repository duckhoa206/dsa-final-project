#pragma once

#include "hold.hpp"

#include <cstddef>
#include <list>
#include <vector>

class HoldIndex {
public:
    std::optional<Hold> get(HoldId id) const;
    std::optional<Hold> get(HoldId id, std::size_t& visited) const;
    void put(const Hold& hold);
    void erase(HoldId id) noexcept;
    std::vector<Hold> records() const;

private:
    using Bucket = std::list<Hold>;
    static std::size_t bucket_for(HoldId id, std::size_t count) noexcept;

    std::vector<Bucket> buckets_{16};
    std::size_t size_ = 0;
};
