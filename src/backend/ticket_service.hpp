/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 28/12/2026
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

struct SectionSummary {
    Section section;
    int held = 0;
    int confirmed = 0;
    int waiting = 0;
};

struct Overview {
    std::vector<SectionSummary> sections;
    int cancelled = 0;
    int expired = 0;
    std::vector<Hold> recent;  // lượt tạo gần nhất đứng trước
};

class TicketService {
public:
    enum class ClockResolution : Minute { minute = 1, millisecond = 60000 };

    explicit TicketService(ClockResolution resolution = ClockResolution::minute)
        : ticks_per_minute_(static_cast<Minute>(resolution)), hold_duration_(5 * ticks_per_minute_) {}

    Outcome<bool> configure_section(std::string section_id, int capacity);
    // Đưa danh sách khu đang lưu về đúng cấu hình mới. Khi bị từ chối, value là mã khu gây lỗi
    // và trạng thái giữ nguyên.
    Outcome<std::string> reconcile_sections(const std::map<std::string, int>& expected);
    Outcome<Hold> create_hold(std::string section_id, std::string customer_id, std::string access_token = {});
    Outcome<Hold> join_waitlist(std::string section_id, std::string customer_id, std::string access_token = {});
    // Trả HOLD_FORBIDDEN khi lượt có mã bí mật và mã đưa vào không khớp.
    Outcome<bool> authorize(HoldId hold_id, const std::string& access_token) const;
    Outcome<Hold> confirm(HoldId hold_id);
    Outcome<Release> cancel(HoldId hold_id);
    Outcome<std::vector<Release>> advance_clock(Minute to_minute);
    std::optional<Hold> lookup(HoldId id) const;
    std::optional<Hold> next_expiring() const;
    std::vector<Section> sections() const;
    // Đếm lại từ các bản ghi ở mỗi lần gọi, O(N), để không phải đồng bộ thêm bộ đếm.
    Overview overview(std::size_t recent_limit) const;
    Minute current_minute() const;
    Outcome<bool> save(const std::filesystem::path& path) const;
    Outcome<bool> load(const std::filesystem::path& path);

private:
    Outcome<Hold> start_hold(Hold hold, int& available);
    std::optional<Hold> promote(const std::string& section_id, Minute now);
    Release release_held(Hold closed, Minute now);

    std::map<std::string, Section> sections_;
    WaitQueue waitlists_;
    std::unordered_set<std::string> active_customers_;
    HoldIndex holds_;
    ExpiryIndex expiry_;
    HoldId next_id_ = 1;
    Minute current_minute_ = 0;
    Minute ticks_per_minute_;
    Minute hold_duration_;
};

TicketService make_demo_service();
