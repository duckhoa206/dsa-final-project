/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 20/12/2026
Nội dung: Lưu nạp và đổi độ phân giải thời gian của lượt giữ vé
*/

#include "ticket_service.hpp"

#include "snapshot.hpp"

#include <algorithm>
#include <limits>
#include <utility>

namespace {
bool valid_hold(const Hold& hold, Minute now, HoldId next_id) {
    if (hold.hold_id <= 0 || hold.hold_id >= next_id ||
        hold.customer_id.empty() || hold.created_at < 0 || hold.created_at > now ||
        (hold.expires_at && *hold.expires_at <= hold.created_at)) {
        return false;
    }
    constexpr auto whitespace = " \t\r\n\v\f";
    if (hold.customer_id.find_first_of(whitespace) == 0 ||
        hold.customer_id.find_last_of(whitespace) == hold.customer_id.size() - 1) {
        return false;
    }

    switch (hold.status) {
        case HoldStatus::WAITING: return !hold.expires_at;
        case HoldStatus::HELD: return hold.expires_at && *hold.expires_at > now;
        case HoldStatus::CONFIRMED: return hold.expires_at.has_value();
        case HoldStatus::CANCELLED: return true;
        case HoldStatus::EXPIRED: return hold.expires_at && *hold.expires_at <= now;
    }
    return false;
}

// Read legacy minute snapshots and preserve finer time units when used by Crow.
std::optional<Minute> rescale(Minute value, Minute from, Minute to, bool round_up = false) {
    if (value < 0) return std::nullopt;
    if (from < to) {
        const auto factor = to / from;
        if (value > std::numeric_limits<Minute>::max() / factor) return std::nullopt;
        return value * factor;
    }
    const auto factor = from / to;
    return value / factor + (round_up && value % factor != 0);
}

}

Outcome<bool> TicketService::save(const std::filesystem::path& path) const {
    Snapshot snapshot;
    snapshot.waitlists = waitlists_.snapshot();
    for (const auto& [id, section] : sections_) {
        snapshot.sections.emplace(id, section.capacity);
        snapshot.waitlists.try_emplace(id);
    }
    snapshot.current_minute = current_minute_;
    snapshot.ticks_per_minute = ticks_per_minute_;
    snapshot.hold_duration = hold_duration_;
    snapshot.next_hold_id = next_id_;
    snapshot.holds = holds_.records();
    std::sort(snapshot.holds.begin(), snapshot.holds.end(), [](const Hold& left, const Hold& right) {
        return left.hold_id < right.hold_id;
    });
    return write_snapshot(path, snapshot);
}

Outcome<bool> TicketService::load(const std::filesystem::path& path) {
    auto input = read_snapshot(path);
    if (!input.ok) return {false, input.code, std::nullopt};
    auto& snapshot = *input.value;
    const Outcome<bool> invalid{false, "INVALID_SNAPSHOT", std::nullopt};
    if (snapshot.version != 1 || snapshot.current_minute < 0 || snapshot.hold_duration <= 0 ||
        snapshot.next_hold_id <= 0 || snapshot.waitlists.size() != snapshot.sections.size()) {
        return invalid;
    }

    if (snapshot.ticks_per_minute != 1 &&
        snapshot.ticks_per_minute != static_cast<Minute>(ClockResolution::millisecond)) return invalid;
    const auto now = rescale(snapshot.current_minute, snapshot.ticks_per_minute, ticks_per_minute_);
    const auto duration = rescale(snapshot.hold_duration, snapshot.ticks_per_minute, ticks_per_minute_, true);
    if (!now || !duration) return invalid;

    TicketService restored(static_cast<ClockResolution>(ticks_per_minute_));
    for (const auto& [id, capacity] : snapshot.sections) {
        if (!restored.configure_section(id, capacity).ok || !restored.sections_.count(id)) {
            return invalid;
        }
    }

    std::unordered_set<HoldId> waiting_ids;
    std::unordered_set<HoldId> seen_ids;
    for (auto hold : snapshot.holds) {
        auto section = restored.sections_.find(hold.section_id);
        if (section == restored.sections_.end() || !valid_hold(hold, snapshot.current_minute,
                                                               snapshot.next_hold_id) ||
            !seen_ids.insert(hold.hold_id).second) {
            return invalid;
        }
        const auto created = rescale(hold.created_at, snapshot.ticks_per_minute, ticks_per_minute_);
        if (!created) return invalid;
        hold.created_at = *created;
        if (hold.expires_at) {
            const auto expires = rescale(*hold.expires_at, snapshot.ticks_per_minute, ticks_per_minute_,
                                         hold.status != HoldStatus::EXPIRED);
            if (!expires) return invalid;
            hold.expires_at = *expires;
        }
        if (!valid_hold(hold, *now, snapshot.next_hold_id)) return invalid;
        const bool waiting = hold.status == HoldStatus::WAITING;
        const bool held = hold.status == HoldStatus::HELD;
        const bool occupies_seat = held || hold.status == HoldStatus::CONFIRMED;
        if ((waiting || occupies_seat) && !restored.active_customers_.insert(hold.customer_id).second) {
            return invalid;
        }
        if (occupies_seat && --section->second.available < 0) return invalid;
        if (waiting) waiting_ids.insert(hold.hold_id);
        if (held) restored.expiry_.add(hold.hold_id, *hold.expires_at);
        restored.holds_.put(hold);
    }

    for (const auto& [id, queue] : snapshot.waitlists) {
        const auto section = restored.sections_.find(id);
        if (section == restored.sections_.end() || (!queue.empty() && section->second.available != 0)) {
            return invalid;
        }
        for (const auto hold_id : queue) {
            if (waiting_ids.erase(hold_id) == 0 || restored.lookup(hold_id)->section_id != id) {
                return invalid;
            }
        }
    }
    if (!waiting_ids.empty()) return invalid;

    restored.waitlists_.replace(snapshot.waitlists);
    restored.current_minute_ = *now;
    restored.hold_duration_ = *duration;
    restored.next_id_ = snapshot.next_hold_id;
    *this = std::move(restored);
    return {true, "OK", std::nullopt};
}
