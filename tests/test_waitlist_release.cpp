/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 28/12/2026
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

    // Đổi cấu hình khu trên dữ liệu đang có.
    auto seats = make_demo_service();
    CHECK(seats.create_hold("A", "an").ok);
    CHECK(seats.join_waitlist("A", "binh").ok);
    CHECK(seats.join_waitlist("A", "chi").ok);

    // Thêm khu mới.
    CHECK(seats.reconcile_sections({{"A", 1}, {"B", 1}, {"C", 2}}).ok);
    CHECK(seats.sections().size() == 3 && seats.sections()[2].available == 2);

    // Tăng sức chứa thì người chờ lâu nhất được cấp trước.
    CHECK(seats.reconcile_sections({{"A", 2}, {"B", 1}, {"C", 2}}).ok);
    CHECK(seats.lookup(2)->status == HoldStatus::HELD && seats.lookup(2)->expires_at == 5);
    CHECK(seats.lookup(3)->status == HoldStatus::WAITING);
    CHECK(seats.sections()[0].capacity == 2 && seats.sections()[0].available == 0);

    // Giảm quá số chỗ trống bị từ chối và không đổi gì.
    const auto shrink = seats.reconcile_sections({{"A", 1}, {"B", 1}, {"C", 2}, {"D", 1}});
    CHECK(!shrink.ok && shrink.value == "A" && seats.sections().size() == 3);
    CHECK(seats.reconcile_sections({{"A", 2}, {"B", 1}, {"C", 1}}).ok);
    CHECK(seats.sections()[2].capacity == 1 && seats.sections()[2].available == 1);

    // Bỏ khu chưa từng dùng được, khu đã có lượt thì không.
    CHECK(seats.reconcile_sections({{"A", 2}, {"B", 1}}).ok && seats.sections().size() == 2);
    const auto drop_used = seats.reconcile_sections({{"B", 1}});
    CHECK(!drop_used.ok && drop_used.value == "A" && seats.sections().size() == 2);

    // Trạng thái sau khi đổi cấu hình vẫn lưu và nạp được.
    CHECK(seats.save("reconciled.json").ok);
    TicketService reopened;
    CHECK(reopened.load("reconciled.json").ok && reopened.sections().size() == 2);
    CHECK(reopened.lookup(3)->status == HoldStatus::WAITING);

    // Mã bí mật: đúng, sai, thiếu, lượt không có mã, lượt được cấp lại và sau khi nạp.
    auto guarded = make_demo_service();
    CHECK(guarded.create_hold("A", "an", "secret-an").ok);
    CHECK(guarded.join_waitlist("A", "binh", "secret-binh").ok);
    CHECK(guarded.create_hold("B", "chi").ok);
    CHECK(guarded.authorize(1, "secret-an").ok);
    CHECK(std::string_view(guarded.authorize(1, "secret-binh").code) == "HOLD_FORBIDDEN");
    CHECK(std::string_view(guarded.authorize(1, "").code) == "HOLD_FORBIDDEN");
    CHECK(guarded.authorize(3, "").ok);
    CHECK(std::string_view(guarded.authorize(9, "").code) == "HOLD_NOT_FOUND");
    CHECK(guarded.cancel(1).value->promoted->access_token == "secret-binh");
    CHECK(guarded.save("guarded.json").ok);
    TicketService reloaded;
    CHECK(reloaded.load("guarded.json").ok);
    CHECK(reloaded.authorize(2, "secret-binh").ok && reloaded.authorize(3, "").ok);
    CHECK(std::string_view(reloaded.authorize(2, "secret-an").code) == "HOLD_FORBIDDEN");

    // Mã khu và mã khách tối đa 64 byte.
    auto limits = make_demo_service();
    CHECK(std::string_view(limits.create_hold("A", std::string(65, 'x')).code) == "INVALID_INPUT");
    CHECK(std::string_view(limits.join_waitlist(std::string(65, 'x'), "an").code) == "INVALID_INPUT");
    CHECK(limits.create_hold("A", "  " + std::string(64, 'x') + "  ").ok);

    std::cout << "OK: hủy, hết hạn và cấp lại đúng khu\n";
}
