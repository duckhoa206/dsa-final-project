#pragma once

#include "hold.hpp"

#include <list>
#include <vector>

class HoldIndex {
public:
    std::optional<Hold> get(HoldId id) const;
    void put(const Hold& hold);
    void erase(HoldId id) noexcept;

private:
    using Bucket = std::list<Hold>;
    static std::size_t bucket_for(HoldId id, std::size_t count);

    std::vector<Bucket> buckets_{16};
    std::size_t size_ = 0;
};
