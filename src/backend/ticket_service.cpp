/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 14/12/2026
Nội dung: Luồng giữ vé trực tiếp cho đồ án Cấu trúc dữ liệu và Giải thuật
*/

#include "ticket_service.hpp"
#include "hold_rules.hpp"

#include <limits>
#include <utility>

namespace {
std::string trim(const std::string& input) {
    const auto first = input.find_first_not_of(" \t\r\n\v\f");
    if (first == std::string::npos) return {};
    return input.substr(first, input.find_last_not_of(" \t\r\n\v\f") - first + 1);
}

const char* wait_rejection(bool valid_input, bool customer_active, const int* available) {
    if (!valid_input) return "INVALID_INPUT";
    if (!available) return "UNKNOWN_SECTION";
    if (customer_active) return "CUSTOMER_ACTIVE";
    if (*available > 0) return "SECTION_HAS_SPACE";
    return nullptr;
}
}

Outcome<bool> TicketService::configure_section(std::string section_id, int capacity) {
    section_id = trim(section_id);
    if (section_id.empty() || capacity <= 0) return {false, "INVALID_INPUT", std::nullopt};
    if (next_id_ != 1) return {false, "INVALID_STATUS", std::nullopt};

    sections_.insert_or_assign(section_id, Section{section_id, capacity, capacity});
    return {true, "OK", std::nullopt};
}

Outcome<Hold> TicketService::start_hold(Hold hold, int& available) {
    if (next_id_ == std::numeric_limits<HoldId>::max() ||
        current_minute_ > std::numeric_limits<Minute>::max() - hold_duration_) {
        return {false, "INTERNAL_ERROR", std::nullopt};
    }
    const auto customer = active_customers_.insert(hold.customer_id).first;
    try {
        holds_.put(hold);
        expiry_.add(hold.hold_id, *hold.expires_at);
    } catch (...) {
        holds_.erase(hold.hold_id);
        active_customers_.erase(customer);
        throw;
    }
    --available;
    ++next_id_;
    return {true, "OK", std::move(hold)};
}

Outcome<Hold> TicketService::create_hold(std::string section_id, std::string customer_id) {
    section_id = trim(section_id);
    customer_id = trim(customer_id);
    auto section = sections_.find(section_id);
    auto* available = section == sections_.end() ? nullptr : &section->second.available;
    const auto* rejection = hold_rejection(!section_id.empty() && !customer_id.empty(),
                                            active_customers_.count(customer_id) > 0,
                                            available);
    if (rejection) return {false, rejection, std::nullopt};

    Hold hold{next_id_, std::move(section_id), std::move(customer_id), current_minute_,
              current_minute_ + hold_duration_, HoldStatus::HELD};
    return start_hold(std::move(hold), *available);
}

Outcome<Hold> TicketService::join_waitlist(std::string section_id, std::string customer_id) {
    section_id = trim(section_id);
    customer_id = trim(customer_id);
    auto section = sections_.find(section_id);
    const int* available = section == sections_.end() ? nullptr : &section->second.available;
    const auto* rejection = wait_rejection(!section_id.empty() && !customer_id.empty(),
                                           active_customers_.count(customer_id) > 0,
                                           available);
    if (rejection) return {false, rejection, std::nullopt};
    if (next_id_ == std::numeric_limits<HoldId>::max()) {
        return {false, "INTERNAL_ERROR", std::nullopt};
    }

    Hold hold{next_id_, std::move(section_id), std::move(customer_id), current_minute_,
              std::nullopt, HoldStatus::WAITING};
    const auto customer = active_customers_.insert(hold.customer_id).first;
    try {
        holds_.put(hold);
        waitlists_.add(hold.section_id, hold.hold_id);
    } catch (...) {
        holds_.erase(hold.hold_id);
        waitlists_.remove(hold.section_id, hold.hold_id);
        active_customers_.erase(customer);
        throw;
    }
    ++next_id_;
    return {true, "OK", std::move(hold)};
}

std::optional<Hold> TicketService::promote(const std::string& section_id, Minute now) {
    const auto next = waitlists_.pop_next(section_id);
    if (!next) return std::nullopt;
    auto hold = *holds_.get(*next);
    if (now > std::numeric_limits<Minute>::max() - hold_duration_) {
        waitlists_.add(section_id, *next);
        return std::nullopt;
    }
    hold.status = HoldStatus::HELD;
    hold.expires_at = now + hold_duration_;
    holds_.put(hold);
    expiry_.add(hold.hold_id, *hold.expires_at);
    return hold;
}

Release TicketService::close_held(Hold hold, HoldStatus status, Minute now) {
    expiry_.remove(hold.hold_id);
    hold.status = status;
    holds_.put(hold);
    active_customers_.erase(hold.customer_id);
    auto promoted = promote(hold.section_id, now);
    if (!promoted) ++sections_.at(hold.section_id).available;
    std::string section = hold.section_id;
    return {std::move(hold), std::move(section), std::move(promoted)};
}

Outcome<Hold> TicketService::confirm(HoldId hold_id) {
    if (hold_id <= 0) return {false, "INVALID_INPUT", std::nullopt};
    auto hold = holds_.get(hold_id);
    if (!hold) return {false, "HOLD_NOT_FOUND", std::nullopt};
    if (hold->status != HoldStatus::HELD) return {false, "INVALID_STATUS", std::nullopt};
    if (*hold->expires_at <= current_minute_) return {false, "HOLD_EXPIRED", std::nullopt};

    expiry_.remove(hold->hold_id);
    hold->status = HoldStatus::CONFIRMED;
    holds_.put(*hold);
    return {true, "OK", std::move(hold)};
}

Outcome<Release> TicketService::cancel(HoldId hold_id) {
    if (hold_id <= 0) return {false, "INVALID_INPUT", std::nullopt};
    auto hold = holds_.get(hold_id);
    if (!hold) return {false, "HOLD_NOT_FOUND", std::nullopt};

    if (hold->status == HoldStatus::WAITING) {
        waitlists_.remove(hold->section_id, hold->hold_id);
        hold->status = HoldStatus::CANCELLED;
        holds_.put(*hold);
        active_customers_.erase(hold->customer_id);
        return {true, "OK", Release{std::move(*hold), std::nullopt, std::nullopt}};
    }
    if (hold->status != HoldStatus::HELD || *hold->expires_at <= current_minute_) {
        return {false, "INVALID_STATUS", std::nullopt};
    }
    return {true, "OK", close_held(std::move(*hold), HoldStatus::CANCELLED, current_minute_)};
}

Outcome<std::vector<Release>> TicketService::advance_clock(Minute to_minute) {
    if (to_minute < current_minute_) return {false, "CLOCK_BACKWARD", std::nullopt};
    std::vector<Release> releases;
    for (const auto id : expiry_.pop_due(to_minute)) {
        auto hold = holds_.get(id);
        if (!hold || hold->status != HoldStatus::HELD) continue;
        releases.push_back(close_held(std::move(*hold), HoldStatus::EXPIRED, to_minute));
    }
    current_minute_ = to_minute;
    return {true, "OK", std::move(releases)};
}

std::optional<Hold> TicketService::lookup(HoldId id) const {
    return holds_.get(id);
}

std::optional<Hold> TicketService::next_expiring() const {
    const auto next = expiry_.peek();
    return next ? lookup(next->second) : std::nullopt;
}

std::vector<Section> TicketService::sections() const {
    std::vector<Section> result;
    for (const auto& entry : sections_) result.push_back(entry.second);
    return result;
}

Minute TicketService::current_minute() const {
    return current_minute_;
}

TicketService make_demo_service() {
    TicketService service;
    service.configure_section("A", 1);
    service.configure_section("B", 1);
    return service;
}
