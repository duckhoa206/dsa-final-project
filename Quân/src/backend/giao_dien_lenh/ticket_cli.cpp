#include "ticket_service.hpp"

#include <charconv>
#include <iostream>
#include <string>
#include <sstream>

int main() {
    auto service = make_demo_service();
    std::cout << "Lệnh: hold <khu> <khách>, lookup <mã>, next, exit\n";
    for (std::string line; std::getline(std::cin, line);) {
        std::istringstream input(line);
        std::string command;
        if (!(input >> command)) continue;

        std::optional<Hold> hold;
        if (command == "exit") break;
        if (command == "hold") {
            std::string section, customer;
            input >> section >> customer;
            const auto result = service.create_hold(section, customer);
            if (!result.ok) {
                std::cout << result.code << '\n';
                continue;
            }
            hold = result.value;
        } else if (command == "lookup") {
            HoldId id = 0;
            std::string value;
            input >> value;
            const auto end = value.data() + value.size();
            const auto result = std::from_chars(value.data(), end, id);
            if (result.ec != std::errc{} || result.ptr != end || id <= 0) {
                std::cout << "INVALID_INPUT\n";
                continue;
            }
            hold = service.lookup(id);
        } else if (command == "next") {
            hold = service.next_expiring();
        } else {
            std::cout << "INVALID_INPUT\n";
            continue;
        }

        if (hold) {
            std::cout << '#' << hold->hold_id << " | khu " << hold->section_id
                      << " | " << hold->customer_id << " | hạn phút " << *hold->expires_at << '\n';
        } else {
            std::cout << (command == "lookup" ? "HOLD_NOT_FOUND" : "EMPTY") << '\n';
        }
    }
}
