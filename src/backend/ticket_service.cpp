/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 28/12/2026
Nội dung: Luồng giữ vé trực tiếp cho đồ án Cấu trúc dữ liệu và Giải thuật
*/

#include "ticket_service.hpp"
#include "hold_rules.hpp"

#include <limits>
#include <unordered_map>
#include <utility>

namespace {
constexpr std::size_t max_id_bytes = 64;

bool valid_ids(const std::string& section_id, const std::string& customer_id) {
    return !section_id.empty() && !customer_id.empty() &&
           section_id.size() <= max_id_bytes && customer_id.size() <= max_id_bytes;
}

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

Outcome<std::string> TicketService::reconcile_sections(const std::map<std::string, int>& expected) {
    auto next = *this;

    // Chỉ bỏ được khu chưa từng có lượt nào, để mã cũ vẫn tra được.
    std::unordered_set<std::string> used;
    for (const auto& hold : holds_.records()) used.insert(hold.section_id);
    auto queues = next.waitlists_.snapshot();
    for (const auto& entry : sections_) {
        if (expected.count(entry.first)) continue;
        if (used.count(entry.first)) return {false, "INCOMPATIBLE_SECTIONS", entry.first};
        next.sections_.erase(entry.first);
        queues.erase(entry.first);
    }
    next.waitlists_.replace(queues);

    for (const auto& [id, capacity] : expected) {
        if (id.empty() || capacity <= 0) return {false, "INVALID_INPUT", id};
        const auto [position, added] = next.sections_.try_emplace(id, Section{id, capacity, capacity});
        if (added) continue;

        auto& section = position->second;
        const int change = capacity - section.capacity;
        if (change < 0 && -change > section.available) return {false, "INCOMPATIBLE_SECTIONS", id};
        section.capacity = capacity;
        section.available += change;

        // Chỗ mới mở thuộc về người đang chờ của khu, theo đúng thứ tự đăng ký.
        while (section.available > 0) {
            if (current_minute_ > std::numeric_limits<Minute>::max() - hold_duration_) {
                return {false, "INTERNAL_ERROR", id};
            }
            if (!next.promote(id, current_minute_)) break;
            --section.available;
        }
    }

    *this = std::move(next);
    return {true, "OK", std::nullopt};
}

Outcome<Hold> TicketService::start_hold(Hold hold, int& available) {
    if (next_id_ == std::numeric_limits<HoldId>::max()) {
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

Outcome<bool> TicketService::authorize(HoldId hold_id, const std::string& access_token) const {
    const auto hold = holds_.get(hold_id);
    if (!hold) return {false, "HOLD_NOT_FOUND", std::nullopt};
    if (!hold->access_token.empty() && hold->access_token != access_token) {
        return {false, "HOLD_FORBIDDEN", std::nullopt};
    }
    return {true, "OK", std::nullopt};
}

Outcome<Hold> TicketService::create_hold(std::string section_id, std::string customer_id,
                                         std::string access_token) {
    section_id = trim(section_id);
    customer_id = trim(customer_id);
    auto section = sections_.find(section_id);
    auto* available = section == sections_.end() ? nullptr : &section->second.available;
    const auto* rejection = hold_rejection(valid_ids(section_id, customer_id),
                                            active_customers_.count(customer_id) > 0,
                                            available);
    if (rejection) return {false, rejection, std::nullopt};

    if (current_minute_ > std::numeric_limits<Minute>::max() - hold_duration_) {
        return {false, "INTERNAL_ERROR", std::nullopt};
    }
    Hold hold{next_id_, std::move(section_id), std::move(customer_id), current_minute_,
              current_minute_ + hold_duration_, HoldStatus::HELD, std::move(access_token)};
    return start_hold(std::move(hold), *available);
}

Outcome<Hold> TicketService::join_waitlist(std::string section_id, std::string customer_id,
                                           std::string access_token) {
    section_id = trim(section_id);
    customer_id = trim(customer_id);
    auto section = sections_.find(section_id);
    const int* available = section == sections_.end() ? nullptr : &section->second.available;
    const auto* rejection = wait_rejection(valid_ids(section_id, customer_id),
                                           active_customers_.count(customer_id) > 0,
                                           available);
    if (rejection) return {false, rejection, std::nullopt};
    if (next_id_ == std::numeric_limits<HoldId>::max()) {
        return {false, "INTERNAL_ERROR", std::nullopt};
    }

    Hold hold{next_id_, std::move(section_id), std::move(customer_id), current_minute_,
              std::nullopt, HoldStatus::WAITING, std::move(access_token)};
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
    hold.status = HoldStatus::HELD;
    hold.expires_at = now + hold_duration_;
    holds_.put(hold);
    expiry_.add(hold.hold_id, *hold.expires_at);
    return hold;
}

Release TicketService::release_held(Hold hold, Minute now) {
    expiry_.remove(hold.hold_id);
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
    auto confirmed = confirm_hold(*hold, current_minute_);
    if (!confirmed.ok) return confirmed;
    expiry_.remove(hold_id);
    holds_.put(*confirmed.value);
    return confirmed;
}

Outcome<Release> TicketService::cancel(HoldId hold_id) {
    if (hold_id <= 0) return {false, "INVALID_INPUT", std::nullopt};
    auto hold = holds_.get(hold_id);
    if (!hold) return {false, "HOLD_NOT_FOUND", std::nullopt};

    auto closed = close_hold(*hold, current_minute_, HoldStatus::CANCELLED);
    if (!closed.ok) return {false, closed.code, std::nullopt};
    if (hold->status == HoldStatus::WAITING) {
        waitlists_.remove(hold->section_id, hold->hold_id);
        holds_.put(*closed.value);
        active_customers_.erase(hold->customer_id);
        return {true, "OK", Release{std::move(*closed.value), std::nullopt, std::nullopt}};
    }
    if (current_minute_ > std::numeric_limits<Minute>::max() - hold_duration_) {
        const auto queues = waitlists_.snapshot();
        const auto queue = queues.find(hold->section_id);
        if (queue != queues.end() && !queue->second.empty()) {
            return {false, "INVALID_INPUT", std::nullopt};
        }
    }
    return {true, "OK", release_held(std::move(*closed.value), current_minute_)};
}

Outcome<std::vector<Release>> TicketService::advance_clock(Minute to_minute) {
    if (to_minute < current_minute_) return {false, "CLOCK_BACKWARD", std::nullopt};
    if (to_minute > std::numeric_limits<Minute>::max() - hold_duration_) {
        const auto queues = waitlists_.snapshot();
        auto pending_expiries = expiry_;
        for (const auto id : pending_expiries.pop_due(to_minute)) {
            const auto queue = queues.find(holds_.get(id)->section_id);
            if (queue != queues.end() && !queue->second.empty()) {
                return {false, "INVALID_INPUT", std::nullopt};
            }
        }
    }
    std::vector<Release> releases;
    for (const auto id : expiry_.pop_due(to_minute)) {
        auto hold = holds_.get(id);
        if (!hold) continue;
        auto closed = close_hold(*hold, to_minute, HoldStatus::EXPIRED);
        if (closed.ok) releases.push_back(release_held(std::move(*closed.value), to_minute));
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

Overview TicketService::overview(std::size_t recent_limit) const {
    Overview result;
    std::unordered_map<std::string, std::size_t> positions;
    for (const auto& [id, section] : sections_) {
        positions.emplace(id, result.sections.size());
        result.sections.push_back({section});
    }
    for (const auto& hold : holds_.records()) {
        auto& summary = result.sections[positions.at(hold.section_id)];
        switch (hold.status) {
            case HoldStatus::WAITING: ++summary.waiting; break;
            case HoldStatus::HELD: ++summary.held; break;
            case HoldStatus::CONFIRMED: ++summary.confirmed; break;
            case HoldStatus::CANCELLED: ++result.cancelled; break;
            case HoldStatus::EXPIRED: ++result.expired; break;
        }
    }
    // Mã tăng theo thứ tự tạo, nên lùi từ mã mới nhất và tra bảng băm.
    for (HoldId id = next_id_ - 1; id > 0 && result.recent.size() < recent_limit; --id) {
        if (auto hold = holds_.get(id)) result.recent.push_back(std::move(*hold));
    }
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
