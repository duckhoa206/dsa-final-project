#pragma once

#include "hold.hpp"

#include <list>
#include <map>
#include <string>
#include <unordered_map>
#include <vector>

class WaitQueue {
public:
    void add(const std::string& section_id, HoldId hold_id);
    bool remove(const std::string& section_id, HoldId hold_id);
    std::optional<HoldId> pop_next(const std::string& section_id);
    std::map<std::string, std::vector<HoldId>> snapshot() const;
    void replace(const std::map<std::string, std::vector<HoldId>>& waitlists);

    WaitQueue() = default;
    WaitQueue(const WaitQueue& other);
    WaitQueue& operator=(const WaitQueue& other);
    WaitQueue(WaitQueue&&) noexcept = default;
    WaitQueue& operator=(WaitQueue&&) noexcept = default;

private:
    struct SectionQueue {
        std::list<HoldId> order;
        std::unordered_map<HoldId, std::list<HoldId>::iterator> at;
    };

    void append(SectionQueue& queue, HoldId hold_id);
    std::map<std::string, SectionQueue> sections_;
};
