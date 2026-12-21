/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 20/12/2026
Nội dung: Bổ sung ca biên vào kiểm thử tích hợp hàng chờ của Nguyễn Hoàng Quân
*/

#include "ticket_service.hpp"

#include <cstdlib>
#include <iostream>
#include <limits>
#include <string_view>

#define CHECK(condition) do { \
    if (!(condition)) { \
        std::cerr << "Dòng " << __LINE__ << ": " << #condition << '\n'; \
        return EXIT_FAILURE; \
    } \
} while (false)

int main() {
    TicketService service;
    CHECK(service.load("waitlist_fixture.json").ok);

    const auto cancelled = service.cancel(1);
    CHECK(cancelled.ok);
    CHECK(cancelled.value->hold.status == HoldStatus::CANCELLED);
    CHECK(cancelled.value->freed_section_id == "A");
    CHECK(cancelled.value->promoted);
    CHECK(cancelled.value->promoted->hold_id == 2);
    CHECK(cancelled.value->promoted->status == HoldStatus::HELD);
    CHECK(cancelled.value->promoted->expires_at == 5);
    CHECK(service.lookup(2)->status == HoldStatus::HELD);
    CHECK(service.sections()[0].available == 0);

    TicketService waiting_only;
    CHECK(waiting_only.load("waitlist_fixture.json").ok);
    const auto drop = waiting_only.cancel(2);
    CHECK(drop.ok && !drop.value->freed_section_id && !drop.value->promoted);
    CHECK(waiting_only.lookup(2)->status == HoldStatus::CANCELLED);
    CHECK(waiting_only.sections()[0].available == 0);

    TicketService clock;
    CHECK(clock.load("waitlist_fixture.json").ok);
    const auto expired = clock.advance_clock(9);
    CHECK(expired.ok && expired.value->size() == 1);
    CHECK((*expired.value)[0].hold.status == HoldStatus::EXPIRED);
    CHECK((*expired.value)[0].promoted->hold_id == 2);
    CHECK((*expired.value)[0].promoted->expires_at == 14);
    CHECK(clock.current_minute() == 9);
    CHECK(clock.lookup(2)->expires_at == 14);

    auto demo = make_demo_service();
    CHECK(demo.create_hold("A", "an").ok);
    CHECK(demo.join_waitlist("A", "binh").ok);
    CHECK(demo.join_waitlist("A", "chi").ok);
    CHECK(std::string_view(demo.join_waitlist("B", "dan").code) == "SECTION_HAS_SPACE");
    CHECK(std::string_view(demo.create_hold("A", "em").code) == "SECTION_FULL");
    CHECK(demo.create_hold("B", "phong").ok);
    const auto other = demo.cancel(1);
    CHECK(other.ok && other.value->promoted && other.value->promoted->hold_id == 2);
    CHECK(other.value->freed_section_id == "A");
    CHECK(demo.lookup(3)->status == HoldStatus::WAITING);
    CHECK(demo.lookup(4)->section_id == "B");
    CHECK(demo.confirm(2).ok);
    CHECK(demo.lookup(2)->status == HoldStatus::CONFIRMED);
    CHECK(demo.next_expiring()->hold_id == 4);
    CHECK(std::string_view(demo.cancel(1).code) == "INVALID_STATUS");

    auto tied = make_demo_service();
    CHECK(tied.create_hold("B", "an").ok);
    CHECK(tied.create_hold("A", "binh").ok);
    CHECK(tied.join_waitlist("A", "chi").ok);
    CHECK(tied.join_waitlist("B", "dung").ok);
    CHECK(tied.next_expiring()->hold_id == 1);
    const auto exact = tied.advance_clock(5);
    CHECK(exact.ok && exact.value->size() == 2);
    CHECK(exact.value->at(0).hold.hold_id == 1);
    CHECK(exact.value->at(0).promoted->hold_id == 4);
    CHECK(exact.value->at(1).hold.hold_id == 2);
    CHECK(exact.value->at(1).promoted->hold_id == 3);
    CHECK(tied.next_expiring()->hold_id == 3);
    CHECK(std::string_view(tied.confirm(1).code) == "HOLD_EXPIRED");
    CHECK(tied.advance_clock(5).value->empty());
    CHECK(std::string_view(tied.advance_clock(4).code) == "CLOCK_BACKWARD");

    auto range = make_demo_service();
    CHECK(range.create_hold("A", "an").ok);
    CHECK(range.join_waitlist("A", "binh").ok);
    constexpr auto max_minute = std::numeric_limits<Minute>::max();
    CHECK(std::string_view(range.advance_clock(max_minute).code) == "INVALID_INPUT");
    CHECK(range.current_minute() == 0);
    CHECK(range.next_expiring()->hold_id == 1);
    CHECK(range.lookup(2)->status == HoldStatus::WAITING);
    CHECK(range.cancel(2).ok);
    CHECK(range.advance_clock(max_minute).ok);
    CHECK(std::string_view(range.create_hold("B", "chi").code) == "INTERNAL_ERROR");

    std::cout << "OK: hủy, hết hạn và cấp lại đúng khu\n";
}
