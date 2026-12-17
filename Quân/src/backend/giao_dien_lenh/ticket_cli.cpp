#include "ticket_service.hpp"

#include <charconv>
#include <iostream>
#include <optional>
#include <string>
#include <sstream>

namespace {
bool parse_id(const std::string& value, HoldId& id) {
    const auto end = value.data() + value.size();
    const auto result = std::from_chars(value.data(), end, id);
    return result.ec == std::errc{} && result.ptr == end && id > 0;
}

void print_hold(const Hold& hold) {
    std::cout << '#' << hold.hold_id << " | khu " << hold.section_id
              << " | " << hold.customer_id;
    switch (hold.status) {
        case HoldStatus::WAITING: std::cout << " | WAITING"; break;
        case HoldStatus::HELD: std::cout << " | HELD"; break;
        case HoldStatus::CONFIRMED: std::cout << " | CONFIRMED"; break;
        case HoldStatus::CANCELLED: std::cout << " | CANCELLED"; break;
        case HoldStatus::EXPIRED: std::cout << " | EXPIRED"; break;
    }
    if (hold.expires_at) std::cout << " | hạn phút " << *hold.expires_at;
    std::cout << '\n';
}

void print_release(const Release& release) {
    print_hold(release.hold);
    if (release.promoted) {
        std::cout << "cấp lại ";
        print_hold(*release.promoted);
    } else if (release.freed_section_id) {
        std::cout << "nhả khu " << *release.freed_section_id << '\n';
    }
}
}

int main() {
    auto service = make_demo_service();
    std::cout << "Lệnh: hold/wait <khu> <khách>, lookup/confirm/cancel <mã>, next, clock <phút>, sections, save/load <đường-dẫn>, exit\n";
    for (std::string line; std::getline(std::cin, line);) {
        std::istringstream input(line);
        std::string command;
        if (!(input >> command)) continue;
        if (command == "exit") break;

        if (command == "sections") {
            std::cout << "phút " << service.current_minute() << '\n';
            for (const auto& section : service.sections()) {
                std::cout << section.section_id << " sức chứa " << section.capacity
                          << " còn " << section.available << '\n';
            }
            continue;
        }
        if (command == "clock") {
            Minute minute = 0;
            std::string value;
            input >> value;
            const auto end = value.data() + value.size();
            const auto parsed = std::from_chars(value.data(), end, minute);
            if (parsed.ec != std::errc{} || parsed.ptr != end || minute < 0) {
                std::cout << "INVALID_INPUT\n";
                continue;
            }
            const auto result = service.advance_clock(minute);
            if (!result.ok) {
                std::cout << result.code << '\n';
                continue;
            }
            if (result.value->empty()) std::cout << "EMPTY\n";
            for (const auto& release : *result.value) print_release(release);
            continue;
        }
        if (command == "save" || command == "load") {
            std::string path;
            input >> path;
            if (path.empty()) {
                std::cout << "INVALID_INPUT\n";
                continue;
            }
            const auto result = command == "save" ? service.save(path) : service.load(path);
            std::cout << result.code << '\n';
            continue;
        }

        std::optional<Hold> hold;
        if (command == "hold" || command == "wait") {
            std::string section, customer;
            input >> section >> customer;
            const auto result = command == "hold"
                                    ? service.create_hold(section, customer)
                                    : service.join_waitlist(section, customer);
            if (!result.ok) {
                std::cout << result.code << '\n';
                continue;
            }
            hold = result.value;
        } else if (command == "lookup" || command == "confirm" || command == "cancel") {
            HoldId id = 0;
            std::string value;
            input >> value;
            if (!parse_id(value, id)) {
                std::cout << "INVALID_INPUT\n";
                continue;
            }
            if (command == "lookup") {
                hold = service.lookup(id);
            } else if (command == "confirm") {
                const auto result = service.confirm(id);
                if (!result.ok) {
                    std::cout << result.code << '\n';
                    continue;
                }
                hold = result.value;
            } else {
                const auto result = service.cancel(id);
                if (!result.ok) {
                    std::cout << result.code << '\n';
                    continue;
                }
                print_release(*result.value);
                continue;
            }
        } else if (command == "next") {
            hold = service.next_expiring();
        } else {
            std::cout << "INVALID_INPUT\n";
            continue;
        }

        if (hold) print_hold(*hold);
        else std::cout << (command == "lookup" ? "HOLD_NOT_FOUND" : "EMPTY") << '\n';
    }
}
