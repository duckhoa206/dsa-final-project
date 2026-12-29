/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Chạy A1–A5 và B1–B6 trên TicketService, ghi đúng ô băm, heap và hàng chờ sau mỗi lệnh.
*/
#include "ticket_service.hpp"

#include <stdexcept>
#include <iomanip>
#include <iostream>

namespace {
constexpr auto khu = "DEMO-113-21";
// TICKET_CLOCK_MS=6000. Mốc 0 là lần giữ đầu của mỗi demo.
// Dùng đồng hồ giả lập, một giây chiếu tương ứng 10.000 mili giây logic.
constexpr Minute second = 10000;

void check(bool ok) {
    if (!ok) throw std::logic_error("Trạng thái lõi khác kịch bản demo.");
}

const char* status(HoldStatus value) {
    switch (value) {
        case HoldStatus::WAITING: return "Đang chờ";
        case HoldStatus::HELD: return "Đang giữ";
        case HoldStatus::CONFIRMED: return "Đã xác nhận";
        case HoldStatus::CANCELLED: return "Đã hủy";
        case HoldStatus::EXPIRED: return "Hết hạn";
    }
    throw std::logic_error("Trạng thái chưa biết");
}

void frame(const char* name, const TicketService& service, HoldId query = 0) {
    const auto& index = service.holds_;
    const auto& heap = service.expiry_.heap_;
    const auto queue = service.waitlists_.snapshot()[khu];
    const auto count = index.buckets_.size();
    std::cout << std::quoted(name) << ":{\"count\":" << count << ",\"records\":[";
    bool first = true;
    for (std::size_t i = 0; i < count; ++i) {
        for (const auto& hold : index.buckets_[i]) {
            const auto id = hold.hold_id;
            check(service.lookup(id)->status == hold.status);
            check(HoldIndex::bucket_for(id, count) == i);
            std::cout << (first ? "" : ",") << "{\"id\":" << id << ",\"bucket\":" << i
                      << ",\"name\":" << std::quoted(hold.customer_id)
                      << ",\"zone\":" << std::stoi(hold.section_id.substr(5))
                      << ",\"status\":" << std::quoted(status(hold.status)) << '}';
            first = false;
        }
    }
    std::cout << "],\"heap\":[";
    for (std::size_t i = 0; i < heap.size(); ++i) {
        const auto [due, id] = heap[i];
        check(service.expiry_.positions_.at(id) == i && service.lookup(id)->expires_at == due);
        std::cout << (i ? "," : "") << '[' << double(due) / second << ',' << id << ']';
    }
    std::cout << "],\"queue\":[";
    for (std::size_t i = 0; i < queue.size(); ++i) {
        check(service.lookup(queue[i])->status == HoldStatus::WAITING);
        std::cout << (i ? "," : "") << queue[i];
    }
    std::cout << ']';
    if (query) {
        std::cout << ",\"query\":{\"id\":" << query << ",\"bucket\":" << HoldIndex::bucket_for(query, count)
                  << ",\"found\":" << std::boolalpha << service.lookup(query).has_value() << '}';
    }
    std::cout << '}';
}
}

int main() {
    TicketService a(TicketService::ClockResolution::millisecond);
    check(a.configure_section("DEMO-124", 5).ok);
    std::cout << "{\n";
    frame("A1", a);
    const auto id = a.create_hold("DEMO-124", "Khách").value.value().hold_id;
    check(id == 1 && a.next_expiring()->hold_id == id);
    std::cout << ",\n";
    frame("A2", a);
    a.advance_clock(11 * second);
    check(a.confirm(id).ok && !a.next_expiring());
    std::cout << ",\n";
    frame("A3", a);
    check(a.lookup(id)->status == HoldStatus::CONFIRMED);
    std::cout << ",\n";
    frame("A4", a, id);
    check(!a.lookup(999999));
    std::cout << ",\n";
    frame("A5", a, 999999);

    TicketService b(TicketService::ClockResolution::millisecond);
    check(b.configure_section("DEMO-128", 10).ok && b.configure_section(khu, 1).ok);
    check(b.create_hold("DEMO-128", "Dũng").value.value().hold_id == 1);
    b.advance_clock(4500); // record.mjs đợi 450 ms rồi mới tạo An.
    check(b.create_hold(khu, "An").value.value().hold_id == 2);
    std::cout << ",\n";
    frame("B0", b);
    b.advance_clock(6 * second);
    check(b.join_waitlist(khu, "Bình").value.value().hold_id == 3);
    std::cout << ",\n";
    frame("Binh", b);
    check(b.join_waitlist(khu, "Chi").value.value().hold_id == 4);
    std::cout << ",\n";
    frame("B1", b);
    check(b.next_expiring()->hold_id == 1 && b.expiry_.positions_.at(2) == 1);
    std::cout << ",\n";
    frame("B2", b);
    // B3: sau khoảng 24 giây, An hủy. Lệnh này cũng cấp vé cho Bình.
    b.advance_clock(24 * second);
    check(b.cancel(2).value.value().promoted.value().hold_id == 3);
    std::cout << ",\n";
    frame("B3", b, 2);
    check(b.advance_clock(*b.next_expiring()->expires_at).value.value().at(0).hold.hold_id == 1);
    check(b.next_expiring()->hold_id == 3);
    std::cout << ",\n";
    frame("B4", b);
    const auto releases = b.advance_clock(*b.next_expiring()->expires_at).value.value();
    check(releases.at(0).hold.hold_id == 3 && releases.at(0).promoted.value().hold_id == 4);
    check(b.next_expiring()->hold_id == 4);
    std::cout << ",\n";
    frame("B5", b);
    check(b.lookup(2)->status == HoldStatus::CANCELLED);
    std::cout << ",\n";
    frame("B6", b, 2);
    std::cout << "\n}\n";
}
