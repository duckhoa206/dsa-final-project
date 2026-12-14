#pragma once

#include "hold.hpp"

#include <filesystem>
#include <map>
#include <vector>

struct Snapshot {
    int version = 1;
    std::map<std::string, int> sections;
    Minute current_minute = 0;
    Minute hold_duration = 5;
    HoldId next_hold_id = 1;
    std::vector<Hold> holds;
    std::map<std::string, std::vector<HoldId>> waitlists;
};

Outcome<Snapshot> read_snapshot(const std::filesystem::path& path);
Outcome<bool> write_snapshot(const std::filesystem::path& path, const Snapshot& snapshot);
