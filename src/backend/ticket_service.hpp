/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 14/12/2026
Nội dung: Luồng giữ vé trực tiếp cho đồ án Cấu trúc dữ liệu và Giải thuật
*/

#pragma once

#include "expiry_index.hpp"
#include "hold_index.hpp"
#include "wait_queue.hpp"

#include <filesystem>
#include <map>
#include <unordered_set>
#include <vector>

struct Section {
    std::string section_id;
    int capacity;
    int available;
};

class TicketService {
public:
    Outcome<bool> configure_section(std::string section_id, int capacity);
    Outcome<Hold> create_hold(std::string section_id, std::string customer_id);
    Outcome<Hold> join_waitlist(std::string section_id, std::string customer_id);
    Outcome<Hold> confirm(HoldId hold_id);
    Outcome<Release> cancel(HoldId hold_id);
    Outcome<std::vector<Release>> advance_clock(Minute to_minute);
    std::optional<Hold> lookup(HoldId id) const;
    std::optional<Hold> next_expiring() const;
    std::vector<Section> sections() const;
    Minute current_minute() const;
    Outcome<bool> save(const std::filesystem::path& path) const;
    Outcome<bool> load(const std::filesystem::path& path);

private:
    Outcome<Hold> start_hold(Hold hold, int& available);
    std::optional<Hold> promote(const std::string& section_id, Minute now);
    Release close_held(Hold hold, HoldStatus status, Minute now);

    std::map<std::string, Section> sections_;
    WaitQueue waitlists_;
    std::unordered_set<std::string> active_customers_;
    HoldIndex holds_;
    ExpiryIndex expiry_;
    HoldId next_id_ = 1;
    Minute current_minute_ = 0;
    Minute hold_duration_ = 5;
};

TicketService make_demo_service();
