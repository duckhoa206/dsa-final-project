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
}

Outcome<bool> TicketService::configure_section(std::string section_id, int capacity) {
    section_id = trim(section_id);
    if (section_id.empty() || capacity <= 0) return {false, "INVALID_INPUT", std::nullopt};
    if (next_id_ != 1) return {false, "INVALID_STATUS", std::nullopt};

    sections_.insert_or_assign(section_id, Section{section_id, capacity, capacity});
    return {true, "OK", std::nullopt};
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

    if (next_id_ == std::numeric_limits<HoldId>::max() ||
        current_minute_ > std::numeric_limits<Minute>::max() - hold_duration_) {
        return {false, "INTERNAL_ERROR", std::nullopt};
    }
    Hold hold{next_id_, std::move(section_id), std::move(customer_id), current_minute_,
              current_minute_ + hold_duration_, HoldStatus::HELD};
    const auto customer = active_customers_.insert(hold.customer_id).first;
    try {
        holds_.put(hold);
        expiry_.add(hold.hold_id, *hold.expires_at);
    } catch (...) {
        holds_.erase(hold.hold_id);
        active_customers_.erase(customer);
        throw;
    }
    --*available;
    ++next_id_;
    return {true, "OK", std::move(hold)};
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
