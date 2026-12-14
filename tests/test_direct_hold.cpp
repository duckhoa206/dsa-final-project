/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 14/12/2026
Nội dung: Luồng giữ vé trực tiếp cho đồ án Cấu trúc dữ liệu và Giải thuật
*/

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
    auto service = make_demo_service();
    CHECK(!service.lookup(1) && !service.next_expiring());
    CHECK(service.sections().size() == 2);
    CHECK(service.sections()[0].available == 1 && service.sections()[1].available == 1);
    const auto first = service.create_hold(" A ", " an ");
    CHECK(first.ok && first.value->hold_id == 1);
    const auto saved = service.lookup(1);
    CHECK(saved && saved->hold_id == 1 && saved->section_id == "A" && saved->customer_id == "an");
    CHECK(saved->created_at == 0 && saved->expires_at == 5 && saved->status == HoldStatus::HELD);
    CHECK(service.next_expiring()->hold_id == 1);

    const auto rejects = [&](const char* section, const char* customer, std::string_view code) {
        const auto outcome = service.create_hold(section, customer);
        return !outcome.ok && !outcome.value && outcome.code == code;
    };
    CHECK(rejects("X", "", "INVALID_INPUT"));
    CHECK(rejects("X", "an", "UNKNOWN_SECTION"));
    CHECK(rejects("A", "an", "CUSTOMER_ACTIVE"));
    CHECK(rejects("B", "an", "CUSTOMER_ACTIVE"));
    CHECK(rejects("A", "binh", "SECTION_FULL"));
    CHECK(service.sections()[0].available == 0 && service.sections()[1].available == 1);
    CHECK(!service.configure_section("C", 5).ok);

    const auto second = service.create_hold("B", "binh");
    CHECK(second.ok && second.value->hold_id == 2 && second.value->expires_at == 5);
    CHECK(service.next_expiring()->hold_id == 1);

    HoldIndex index;
    for (HoldId id = 1; id <= 48; ++id) {
        index.put({id, "A", "an", 0, 5, HoldStatus::HELD});
    }
    index.put({17, "B", "binh", 0, 5, HoldStatus::CONFIRMED});
    CHECK(index.get(1)->section_id == "A" && index.get(17)->status == HoldStatus::CONFIRMED);
    CHECK(!index.get(49));

    ExpiryIndex expiry;
    CHECK(!expiry.peek());
    expiry.add(8, 5);
    expiry.add(2, 5);
    expiry.add(8, 1);
    CHECK(expiry.peek()->second == 2);
    expiry.add(7, 4);
    CHECK(expiry.peek()->second == 7);

    std::cout << "OK: giữ vé trực tiếp, bảng tra và heap\n";
}
