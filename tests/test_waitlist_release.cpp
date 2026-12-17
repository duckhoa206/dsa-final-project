#include "ticket_service.hpp"

#include <cstdlib>
#include <iostream>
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

    std::cout << "OK: hủy, hết hạn và cấp lại đúng khu\n";
}
