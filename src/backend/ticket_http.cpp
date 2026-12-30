/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 30/12/2026
Nội dung: Giao diện HTTP cho hệ thống đặt vé sự kiện thể thao
*/

#include "ticket_service.hpp"

#include <crow.h>

#include <charconv>
#include <chrono>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <iterator>
#include <limits>
#include <algorithm>
#include <mutex>
#include <random>
#include <string_view>
#include <unordered_set>
#include <utility>

namespace {
using Json = crow::json::wvalue;

const char* status_name(HoldStatus status) {
    switch (status) {
        case HoldStatus::WAITING: return "WAITING";
        case HoldStatus::HELD: return "HELD";
        case HoldStatus::CONFIRMED: return "CONFIRMED";
        case HoldStatus::CANCELLED: return "CANCELLED";
        case HoldStatus::EXPIRED: return "EXPIRED";
    }
    return "";
}

Json hold_json(const Hold& hold) {
    Json value;
    value["hold_id"] = hold.hold_id;
    value["section_id"] = hold.section_id;
    value["customer_id"] = hold.customer_id;
    value["created_at"] = hold.created_at;
    if (hold.expires_at) value["expires_at"] = *hold.expires_at;
    else value["expires_at"] = nullptr;
    value["status"] = status_name(hold.status);
    return value;
}

crow::response reply(int status, const char* code, Json value = nullptr) {
    Json body;
    body["ok"] = status < 400;
    body["code"] = code;
    body["value"] = std::move(value);

    crow::response response(status, std::move(body));
    response.set_header("Cache-Control", "no-store");
    return response;
}

int error_status(std::string_view code) {
    if (code == "INVALID_INPUT") return 400;
    if (code == "HOLD_FORBIDDEN") return 403;
    if (code == "UNKNOWN_SECTION" || code == "HOLD_NOT_FOUND") return 404;
    if (code == "CUSTOMER_ACTIVE" || code == "SECTION_FULL" || code == "SECTION_HAS_SPACE" ||
        code == "INVALID_STATUS" || code == "HOLD_EXPIRED" || code == "CLOCK_BACKWARD") return 409;
    return 500;
}

Json release_json(const Release& release) {
    Json value;
    value["hold"] = hold_json(release.hold);
    value["freed_section_id"] = release.freed_section_id ? Json(*release.freed_section_id) : Json(nullptr);
    value["promoted"] = release.promoted ? hold_json(*release.promoted) : Json(nullptr);
    return value;
}

Json releases_json(const std::vector<Release>& releases) {
    Json::list values;
    for (const auto& release : releases) values.push_back(release_json(release));
    return Json(std::move(values));
}

std::optional<std::int64_t> nonnegative_integer(std::string_view input) {
    if (input.empty() || input.front() < '0' || input.front() > '9') return std::nullopt;
    std::int64_t value = 0;
    const auto end = input.data() + input.size();
    const auto parsed = std::from_chars(input.data(), end, value);
    if (parsed.ec != std::errc{} || parsed.ptr != end) return std::nullopt;
    return value;
}

// Crow giữ nguyên byte trong chuỗi JSON, còn snapshot chỉ ghi được UTF-8 hợp lệ.
bool valid_utf8(std::string_view text) {
    for (std::size_t i = 0; i < text.size();) {
        const auto lead = static_cast<unsigned char>(text[i]);
        const std::size_t length = lead < 0x80 ? 1 : (lead >> 5) == 0x6 ? 2 : (lead >> 4) == 0xE ? 3
                                   : (lead >> 3) == 0x1E ? 4 : 0;
        if (length == 0 || i + length > text.size()) return false;
        std::uint32_t code = length == 1 ? lead : lead & (0x7F >> length);
        for (std::size_t j = 1; j < length; ++j) {
            const auto next = static_cast<unsigned char>(text[i + j]);
            if ((next >> 6) != 0x2) return false;
            code = (code << 6) | (next & 0x3F);
        }
        constexpr std::uint32_t minimum[] = {0, 0, 0x80, 0x800, 0x10000};
        if (code < minimum[length] || code > 0x10FFFF || (code >= 0xD800 && code <= 0xDFFF)) return false;
        i += length;
    }
    return true;
}

// 128 bit ngẫu nhiên từ hệ điều hành, viết dạng 32 ký tự hex.
std::string new_access_token() {
    static constexpr char digits[] = "0123456789abcdef";
    std::random_device random;
    std::string token;
    for (int word = 0; word < 4; ++word) {
        auto bits = static_cast<std::uint32_t>(random());
        for (int i = 0; i < 8; ++i, bits >>= 4) token += digits[bits & 0xF];
    }
    return token;
}

bool configure_demo_seats(TicketService& service, const char* path) {
    std::ifstream file(path);
    if (!file) return false;

    const std::string contents{std::istreambuf_iterator<char>{file}, {}};
    const auto seats = crow::json::load(contents);
    using Type = crow::json::type;
    if (!seats || seats.t() != Type::List || seats.size() == 0) return false;

    std::unordered_set<std::string> section_ids;
    for (const auto& seat : seats) {
        if (seat.t() != Type::Object || !seat.has("sectionId") || seat["sectionId"].t() != Type::String) {
            return false;
        }
        const std::string id(seat["sectionId"].s());
        std::int64_t capacity = 1;
        if (seat.has("capacity")) {
            if (seat["capacity"].t() != Type::Number) return false;
            const auto parsed = nonnegative_integer(static_cast<std::string>(seat["capacity"]));
            if (!parsed || *parsed > 1000) return false;
            capacity = *parsed;
        }
        if (id.find_first_of(" \t\r\n\v\f") != std::string::npos ||
            !section_ids.insert(id).second || !service.configure_section(id, static_cast<int>(capacity)).ok) {
            return false;
        }
    }
    return true;
}

bool same_inventory(const std::vector<Section>& before, const std::vector<Section>& after) {
    if (before.size() != after.size()) return false;
    for (std::size_t index = 0; index < before.size(); ++index) {
        if (before[index].section_id != after[index].section_id ||
            before[index].capacity != after[index].capacity) return false;
    }
    return true;
}
}

int main(int argc, char* argv[]) {
    if (argc > 3) {
        std::cerr << "Usage: ticket_http [demo-seats.json [snapshot.json]]\n";
        return 1;
    }
    using Clock = std::chrono::steady_clock;
    using Milliseconds = std::chrono::milliseconds;
    Milliseconds minute_length{};
    if (const char* setting = std::getenv("TICKET_CLOCK_MS")) {
        const auto value = nonnegative_integer(setting);
        if (!value || *value < 1000 || *value > 60000) {
            std::cerr << "Invalid TICKET_CLOCK_MS\n";
            return 1;
        }
        minute_length = Milliseconds(*value);
    }
    const auto resolution = minute_length.count() > 0 ? TicketService::ClockResolution::millisecond
                                                      : TicketService::ClockResolution::minute;
    const auto ticks_per_minute = static_cast<Minute>(resolution);
    TicketService service(resolution);
    if (argc == 1 && (!service.configure_section("A", 1).ok || !service.configure_section("B", 1).ok)) {
        return 1;
    }
    if (argc >= 2 && !configure_demo_seats(service, argv[1])) {
        std::cerr << "Invalid demo seats file: " << argv[1] << '\n';
        return 1;
    }
    const std::filesystem::path snapshot = argc == 3 ? argv[2] : "";
    if (!snapshot.empty()) {
        std::error_code error;
        const bool exists = std::filesystem::exists(snapshot, error);
        if (error) {
            std::cerr << "Cannot inspect snapshot: " << snapshot << '\n';
            return 1;
        }
        if (exists) {
            std::map<std::string, int> expected;
            for (const auto& section : service.sections()) expected.emplace(section.section_id, section.capacity);
            if (!service.load(snapshot).ok) {
                std::cerr << "Invalid snapshot: " << snapshot << '\n';
                return 1;
            }
            const auto saved_sections = service.sections();
            const auto reconciled = service.reconcile_sections(expected);
            if (!reconciled.ok) {
                std::cerr << "Incompatible snapshot: " << snapshot << " (section "
                          << reconciled.value.value_or("") << ")\n";
                return 1;
            }
            if (!same_inventory(saved_sections, service.sections()) && !service.save(snapshot).ok) {
                std::cerr << "Cannot save snapshot: " << snapshot << '\n';
                return 1;
            }
        }
    }
    unsigned short port = 8080;
    if (const char* configured_port = std::getenv("TICKET_HTTP_PORT")) {
        const std::string_view input(configured_port);
        const auto end = input.data() + input.size();
        const auto parsed = std::from_chars(input.data(), end, port);
        if (parsed.ec != std::errc{} || parsed.ptr != end || port == 0) {
            std::cerr << "Invalid TICKET_HTTP_PORT\n";
            return 1;
        }
    }
    const auto initial_minute = service.current_minute();
    const auto clock_start = Clock::now();
    const auto elapsed = [&] {
        return std::chrono::duration_cast<Milliseconds>(Clock::now() - clock_start);
    };
    auto saved_tick = initial_minute;
    const auto synchronize_clock = [&] {
        if (minute_length.count() == 0) return true;
        const auto wall = elapsed();
        const auto ticks = (wall / minute_length) * ticks_per_minute +
                           (wall % minute_length).count() * ticks_per_minute / minute_length.count();
        if (ticks > std::numeric_limits<Minute>::max() - initial_minute) return false;
        const auto target = initial_minute + ticks;
        if (target <= service.current_minute()) return true;
        const auto next = service.next_expiring();
        const bool due = next && *next->expires_at <= target;
        if (snapshot.empty() || (!due && (!next || target - saved_tick < ticks_per_minute))) {
            return service.advance_clock(target).ok;
        }
        auto pending = service;
        if (!pending.advance_clock(target).ok || !pending.save(snapshot).ok) return false;
        service = std::move(pending);
        saved_tick = target;
        return true;
    };
    const auto timed_hold_json = [&](const Hold& hold) {
        auto value = hold_json(hold);
        value["requires_token"] = !hold.access_token.empty();
        value["created_at"] = hold.created_at / ticks_per_minute;
        if (hold.expires_at) {
            value["expires_at"] = *hold.expires_at / ticks_per_minute +
                                  (*hold.expires_at % ticks_per_minute != 0);
        }
        if (minute_length.count() > 0 && hold.status == HoldStatus::HELD && hold.expires_at) {
            const auto remaining = *hold.expires_at - service.current_minute();
            value["remaining_ms"] = (remaining / ticks_per_minute) * minute_length.count() +
                (remaining % ticks_per_minute) * minute_length.count() / ticks_per_minute;
        }
        return value;
    };
    std::mutex mutex;
    crow::SimpleApp app;
    app.exception_handler([](crow::response& response) {
        response = reply(500, "INTERNAL_ERROR");
    });

    if (minute_length.count() > 0) {
        app.tick(std::chrono::seconds(1), [&] {
            std::lock_guard lock(mutex);
            synchronize_clock();
        });
    }

    CROW_ROUTE(app, "/api/sections")([&] {
        std::lock_guard lock(mutex);
        if (!synchronize_clock()) return reply(503, "SNAPSHOT_WRITE_FAILED");
        Json::list rows;
        for (const auto& section : service.sections()) {
            Json row;
            row["section_id"] = section.section_id;
            row["capacity"] = section.capacity;
            row["available"] = section.available;
            rows.push_back(std::move(row));
        }
        Json value;
        value["current_minute"] = service.current_minute() / ticks_per_minute;
        value["sections"] = std::move(rows);
        return reply(200, "OK", std::move(value));
    });

    // Số liệu công khai, không kèm mã khách hay mã bí mật.
    CROW_ROUTE(app, "/api/overview")([&] {
        std::lock_guard lock(mutex);
        if (!synchronize_clock()) return reply(503, "SNAPSHOT_WRITE_FAILED");
        const auto overview = service.overview(8);
        int capacity = 0, available = 0, held = 0, confirmed = 0, waiting = 0;
        Json::list sections;
        for (const auto& summary : overview.sections) {
            capacity += summary.section.capacity;
            available += summary.section.available;
            held += summary.held;
            confirmed += summary.confirmed;
            waiting += summary.waiting;
            Json row;
            row["section_id"] = summary.section.section_id;
            row["capacity"] = summary.section.capacity;
            row["available"] = summary.section.available;
            row["held"] = summary.held;
            row["confirmed"] = summary.confirmed;
            row["waiting"] = summary.waiting;
            sections.push_back(std::move(row));
        }
        Json recent{Json::list{}};
        for (std::size_t index = 0; index < overview.recent.size(); ++index) {
            const auto& hold = overview.recent[index];
            recent[index]["hold_id"] = hold.hold_id;
            recent[index]["section_id"] = hold.section_id;
            recent[index]["status"] = status_name(hold.status);
            recent[index]["created_at"] = hold.created_at / ticks_per_minute;
        }
        Json value;
        value["current_minute"] = service.current_minute() / ticks_per_minute;
        Json totals;
        totals["capacity"] = capacity;
        totals["available"] = available;
        totals["held"] = held;
        totals["confirmed"] = confirmed;
        totals["waiting"] = waiting;
        totals["cancelled"] = overview.cancelled;
        totals["expired"] = overview.expired;
        value["totals"] = std::move(totals);
        if (const auto next = service.next_expiring()) {
            auto timed = timed_hold_json(*next);
            Json expiring;
            expiring["hold_id"] = next->hold_id;
            expiring["section_id"] = next->section_id;
            expiring["expires_at"] = std::move(timed["expires_at"]);
            if (minute_length.count() > 0) expiring["remaining_ms"] = std::move(timed["remaining_ms"]);
            value["next_expiring"] = std::move(expiring);
        } else {
            value["next_expiring"] = nullptr;
        }
        value["sections"] = std::move(sections);
        value["recent"] = std::move(recent);
        return reply(200, "OK", std::move(value));
    });

    const auto mutate = [&](const auto& action, int status, const auto& encode) {
        std::lock_guard lock(mutex);
        if (!synchronize_clock()) return reply(503, "SNAPSHOT_WRITE_FAILED");
        // Publish the updated demo state only after the snapshot has been written.
        std::optional<TicketService> pending;
        if (!snapshot.empty()) pending.emplace(service);
        auto& target = pending ? *pending : service;
        const auto result = action(target);
        if (!result.ok) return reply(error_status(result.code), result.code);
        auto response = reply(status, result.code, encode(*result.value));
        if (pending) {
            if (!pending->save(snapshot).ok) return reply(503, "SNAPSHOT_WRITE_FAILED");
            service = std::move(*pending);
            saved_tick = service.current_minute();
        }
        return response;
    };

    const auto register_customer = [&](const crow::request& request, auto action) {
        const auto body = crow::json::load(request.body);
        using Type = crow::json::type;
        if (!body || body.t() != Type::Object || !body.has("section_id") ||
            !body.has("customer_id") || body["section_id"].t() != Type::String ||
            body["customer_id"].t() != Type::String) {
            return reply(400, "INVALID_INPUT");
        }
        const std::string section_id(body["section_id"].s());
        const std::string customer_id(body["customer_id"].s());
        if (!valid_utf8(section_id) || !valid_utf8(customer_id)) return reply(400, "INVALID_INPUT");
        const auto token = new_access_token();
        // Chỉ phản hồi tạo lượt được mang mã bí mật.
        return mutate([&](TicketService& target) {
            return (target.*action)(section_id, customer_id, token);
        }, 201, [&](const Hold& hold) {
            auto value = timed_hold_json(hold);
            value["access_token"] = hold.access_token;
            return value;
        });
    };

    CROW_ROUTE(app, "/api/holds").methods(crow::HTTPMethod::Post)
    ([&](const crow::request& request) {
        return register_customer(request, &TicketService::create_hold);
    });
    CROW_ROUTE(app, "/api/waitlist").methods(crow::HTTPMethod::Post)
    ([&](const crow::request& request) {
        return register_customer(request, &TicketService::join_waitlist);
    });

    CROW_ROUTE(app, "/api/holds/<string>")([&](const std::string& input) {
        const auto id = nonnegative_integer(input);
        if (!id || *id == 0) return reply(400, "INVALID_INPUT");
        std::lock_guard lock(mutex);
        if (!synchronize_clock()) return reply(503, "SNAPSHOT_WRITE_FAILED");
        const auto hold = service.lookup(*id);
        if (!hold) return reply(404, "HOLD_NOT_FOUND");
        return reply(200, "OK", timed_hold_json(*hold));
    });

    const auto update_hold = [&](const crow::request& request, const std::string& input, auto action,
                                 const auto& encode) {
        const auto id = nonnegative_integer(input);
        if (!id || *id == 0) return reply(400, "INVALID_INPUT");
        const auto token = request.get_header_value("X-Hold-Token");
        return mutate([&](TicketService& target) {
            const auto allowed = target.authorize(*id, token);
            if (!allowed.ok) return decltype((target.*action)(*id)){false, allowed.code, std::nullopt};
            return (target.*action)(*id);
        }, 200, encode);
    };

    CROW_ROUTE(app, "/api/holds/<string>/confirm").methods(crow::HTTPMethod::Post)
    ([&](const crow::request& request, const std::string& input) {
        return update_hold(request, input, &TicketService::confirm, timed_hold_json);
    });
    CROW_ROUTE(app, "/api/holds/<string>/cancel").methods(crow::HTTPMethod::Post)
    ([&](const crow::request& request, const std::string& input) {
        return update_hold(request, input, &TicketService::cancel, [&](const Release& release) {
            auto value = release_json(release);
            value["hold"] = timed_hold_json(release.hold);
            if (release.promoted) value["promoted"] = timed_hold_json(*release.promoted);
            return value;
        });
    });
    CROW_ROUTE(app, "/api/next-expiring")([&] {
        std::lock_guard lock(mutex);
        if (!synchronize_clock()) return reply(503, "SNAPSHOT_WRITE_FAILED");
        const auto hold = service.next_expiring();
        return reply(200, "OK", hold ? timed_hold_json(*hold) : Json(nullptr));
    });
    CROW_ROUTE(app, "/api/clock/advance").methods(crow::HTTPMethod::Post)
    ([&](const crow::request& request) {
        if (minute_length.count() > 0) return reply(409, "CLOCK_AUTOMATIC");
        const auto body = crow::json::load(request.body);
        if (!body || body.t() != crow::json::type::Object || !body.has("to_minute") ||
            body["to_minute"].t() != crow::json::type::Number) {
            return reply(400, "INVALID_INPUT");
        }
        const auto minute = nonnegative_integer(static_cast<std::string>(body["to_minute"]));
        if (!minute) return reply(400, "INVALID_INPUT");
        return mutate([&](TicketService& target) {
            return target.advance_clock(*minute);
        }, 200, releases_json);
    });

    // Khi chạy demo, log từng request sẽ đẩy danh sách địa chỉ trôi khỏi terminal.
    if (std::getenv("TICKET_CLOCK_MS")) app.loglevel(crow::LogLevel::Warning);
    app.bindaddr("127.0.0.1").port(port).run();
}
