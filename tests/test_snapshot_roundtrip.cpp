/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 20/12/2026
Nội dung: Kiểm thử lưu và nạp trạng thái giữ vé
*/

#include "snapshot.hpp"
#include "ticket_service.hpp"

#include <cstdlib>
#include <fstream>
#include <iostream>
#include <limits>
#include <string_view>

#define CHECK(condition) do { \
    if (!(condition)) { \
        std::cerr << "Line " << __LINE__ << ": " << #condition << '\n'; \
        return EXIT_FAILURE; \
    } \
} while (false)

namespace {
bool same_hold(const Hold& a, const Hold& b) {
    return a.hold_id == b.hold_id && a.section_id == b.section_id &&
           a.customer_id == b.customer_id && a.created_at == b.created_at &&
           a.expires_at == b.expires_at && a.status == b.status;
}
}

int main() {
    const std::filesystem::path fixture = "snapshot_v1.json";
    const std::filesystem::path saved = "saved_snapshot.json";
    const std::filesystem::path bad = "invalid_snapshot.json";
    const auto original = read_snapshot(fixture);
    CHECK(original.ok && original.value->holds.size() == 8);

    TicketService fine_clock(TicketService::ClockResolution::millisecond);
    CHECK(fine_clock.load(fixture).ok);
    CHECK(fine_clock.current_minute() == 7 * 60000);
    CHECK(fine_clock.next_expiring()->expires_at == 10 * 60000);
    CHECK(fine_clock.save(saved).ok);
    CHECK(read_snapshot(saved).value->ticks_per_minute == 60000);
    TicketService restored_minutes;
    CHECK(restored_minutes.load(saved).ok);
    CHECK(restored_minutes.current_minute() == 7);
    for (const auto& expected : original.value->holds) {
        const auto actual = restored_minutes.lookup(expected.hold_id);
        CHECK(actual && same_hold(*actual, expected));
    }

    auto service = make_demo_service();
    CHECK(service.create_hold("B", "previous").ok);
    CHECK(service.load(fixture).ok);
    for (const auto& expected : original.value->holds) {
        const auto actual = service.lookup(expected.hold_id);
        CHECK(actual && same_hold(*actual, expected));
    }
    CHECK(!service.lookup(11));
    CHECK(service.lookup(9).value().customer_id == u8"Kh\u00e1ch \u0111\u1ebfn sau");
    CHECK(service.current_minute() == 7 && service.next_expiring().value().hold_id == 1);
    CHECK(service.sections()[0].available == 0 && service.sections()[1].available == 1);
    CHECK(service.create_hold("B", "First in line").code == std::string_view("CUSTOMER_ACTIVE"));
    CHECK(service.create_hold("B", "Confirmed").code == std::string_view("CUSTOMER_ACTIVE"));

    CHECK(service.save(saved).ok);
    CHECK(service.save(saved).ok);
    auto reloaded = read_snapshot(saved);
    CHECK(reloaded.ok && reloaded.value->waitlists == original.value->waitlists);
    CHECK(reloaded.value->next_hold_id == 12 && reloaded.value->hold_duration == 6);

    auto invalid_encoding = *reloaded.value;
    invalid_encoding.holds.front().customer_id = "\xff";
    CHECK(std::string_view(write_snapshot(saved, invalid_encoding).code) == "INVALID_SNAPSHOT");
    TicketService restored;
    CHECK(restored.load(saved).ok && restored.next_expiring().value().hold_id == 1);
    for (const auto& expected : original.value->holds) {
        const auto actual = restored.lookup(expected.hold_id);
        CHECK(actual && same_hold(*actual, expected));
    }
    const auto created = restored.create_hold("B", "Cancelled");
    CHECK(created.ok && created.value->hold_id == 12 && created.value->expires_at == 13);
    CHECK(std::string_view(restored.save(".").code) == "IO_ERROR");
    CHECK(std::string_view(restored.load("absent_snapshot.json").code) == "IO_ERROR");

    const auto refuses = [&](const Snapshot& invalid) {
        return write_snapshot(bad, invalid).ok &&
               std::string_view(service.load(bad).code) == "INVALID_SNAPSHOT" &&
               service.next_expiring().value().hold_id == 1 && service.sections()[1].available == 1 &&
               service.current_minute() == 7 && !service.lookup(12);
    };
    auto invalid = *original.value;
    invalid.version = 2;
    CHECK(refuses(invalid));
    invalid = *original.value;
    invalid.holds.push_back(invalid.holds.front());
    CHECK(refuses(invalid));
    invalid = *original.value;
    invalid.waitlists["A"] = {4, 4};
    CHECK(refuses(invalid));
    invalid.waitlists["A"] = {4};
    CHECK(refuses(invalid));
    invalid.waitlists["A"] = {4, 9, 2};
    CHECK(refuses(invalid));
    invalid = *original.value;
    invalid.sections["A"] = 1;
    CHECK(refuses(invalid));
    invalid = *original.value;
    invalid.sections["A"] = 3;
    CHECK(refuses(invalid));
    invalid = *original.value;
    invalid.current_minute = 10;
    CHECK(refuses(invalid));
    invalid = *original.value;
    invalid.holds.front().customer_id = "Held";
    CHECK(refuses(invalid));
    invalid = *original.value;
    invalid.holds.front().section_id = "X";
    CHECK(refuses(invalid));
    invalid = *original.value;
    invalid.next_hold_id = 9;
    CHECK(refuses(invalid));

    for (const auto* bytes : {"{",
                            "{\"version\":2,\"version\":1,\"sections\":{},"
                            "\"current_minute\":0,\"hold_duration\":5,\"next_hold_id\":1,"
                            "\"holds\":[],\"waitlists\":{}}",
                            "{\"version\":1,\"sections\":{},\"current_minute\":0,"
                            "\"hold_duration\":5,\"next_hold_id\":9223372036854775808,"
                            "\"holds\":[],\"waitlists\":{}}",
                            "{\"version\":1,\"sections\":{},\"current_minute\":0,"
                            "\"hold_duration\":5.0,\"next_hold_id\":1,"
                            "\"holds\":[],\"waitlists\":{}}"}) {
        std::ofstream(bad) << bytes;
        CHECK(std::string_view(service.load(bad).code) == "INVALID_SNAPSHOT");
        CHECK(service.next_expiring().value().hold_id == 1 && service.sections()[0].available == 0);
    }

    Snapshot extremes;
    extremes.current_minute = std::numeric_limits<Minute>::max();
    extremes.next_hold_id = std::numeric_limits<HoldId>::max() - 1;
    extremes.sections = {{"A", 1}};
    extremes.waitlists = {{"A", {}}};
    CHECK(write_snapshot(saved, extremes).ok && restored.load(saved).ok);
    CHECK(std::string_view(restored.create_hold("A", "Overflow").code) == "INTERNAL_ERROR");
    CHECK(restored.sections()[0].available == 1 && !restored.next_expiring());
}
