/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Chạy kịch bản của Quân đến cancel 1, sau đó thêm hai lượt để gỡ giữa hàng A.
*/
#include "ticket_service.hpp"

#include <cassert>
#include <iostream>

using Line = std::vector<HoldId>;

void frame(const TicketService& service, const char* op, const Line& expected,
           HoldId held_a, HoldId cancelled = 0) {
    const auto lines = service.waitlists_.snapshot();
    assert(lines.at("A") == expected && lines.at("B") == Line{4});
    if (cancelled) assert(service.lookup(cancelled)->status == HoldStatus::CANCELLED);
    std::cout << "  {\"op\":\"" << op << "\"";
    if (cancelled) std::cout << ",\"cancelled\":" << cancelled;
    for (const auto& [area, line] : lines) {
        const auto held = service.lookup(area == "A" ? held_a : 3).value();
        assert(held.status == HoldStatus::HELD && held.section_id == area);
        std::cout << ",\"" << area << "\":{\"held\":" << held.hold_id << ",\"waiting\":[";
        for (std::size_t i = 0; i < line.size(); ++i) {
            const auto hold = service.lookup(line[i]).value();
            assert(hold.status == HoldStatus::WAITING && hold.section_id == area);
            std::cout << (i ? "," : "") << hold.hold_id;
        }
        std::cout << "]}";
    }
    std::cout << '}';
}

int main() {
    TicketService service;
    service.configure_section("A", 1);
    service.configure_section("B", 1);
    const auto first = service.create_hold("A", "an").value.value();
    const auto next = service.join_waitlist("A", "binh").value.value();
    service.create_hold("B", "chi");
    service.join_waitlist("B", "dan");
    service.join_waitlist("A", "em");
    assert(service.next_expiring().value().hold_id == 1);
    std::cout << "{\"frames\":[\n";
    frame(service, "start", {2, 5}, first.hold_id);
    const auto release = service.cancel(first.hold_id).value.value();
    const auto promoted = release.promoted.value();
    assert(promoted.hold_id == next.hold_id && promoted.customer_id == next.customer_id);
    std::cout << ",\n";
    frame(service, "promote", {5}, promoted.hold_id, first.hold_id);

    const auto middle = service.join_waitlist("A", "giang").value.value();
    service.join_waitlist("A", "hai");
    std::cout << ",\n";
    frame(service, "append", {5, 6, 7}, promoted.hold_id);
    const auto removed = service.cancel(middle.hold_id).value.value();
    assert(!removed.promoted && !removed.freed_section_id);
    std::cout << ",\n";
    frame(service, "remove", {5, 7}, promoted.hold_id, removed.hold.hold_id);
    std::cout << "\n]}\n";
}
