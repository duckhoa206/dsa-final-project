/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 16/12/2026
Nội dung: Luồng giữ vé trực tiếp cho đồ án Cấu trúc dữ liệu và Giải thuật
*/

#include "ticket_service.hpp"

#include <crow.h>

#include <charconv>
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <iterator>
#include <mutex>
#include <string_view>
#include <unordered_set>
#include <utility>

namespace {
using Json = crow::json::wvalue;

Json hold_json(const Hold& hold) {
    Json value;
    value["hold_id"] = hold.hold_id;
    value["section_id"] = hold.section_id;
    value["customer_id"] = hold.customer_id;
    value["created_at"] = hold.created_at;
    if (hold.expires_at) value["expires_at"] = *hold.expires_at;
    else value["expires_at"] = nullptr;
    switch (hold.status) {
        case HoldStatus::WAITING: value["status"] = "WAITING"; break;
        case HoldStatus::HELD: value["status"] = "HELD"; break;
        case HoldStatus::CONFIRMED: value["status"] = "CONFIRMED"; break;
        case HoldStatus::CANCELLED: value["status"] = "CANCELLED"; break;
        case HoldStatus::EXPIRED: value["status"] = "EXPIRED"; break;
    }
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

int hold_error_status(std::string_view code) {
    if (code == "INVALID_INPUT") return 400;
    if (code == "UNKNOWN_SECTION") return 404;
    if (code == "CUSTOMER_ACTIVE" || code == "SECTION_FULL") return 409;
    return 500;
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
        if (id.find_first_of(" \t\r\n\v\f") != std::string::npos ||
            !section_ids.insert(id).second || !service.configure_section(id, 1).ok) {
            return false;
        }
    }
    return true;
}

bool same_inventory(const std::vector<Section>& expected, const std::vector<Section>& loaded) {
    if (expected.size() != loaded.size()) return false;
    for (std::size_t index = 0; index < expected.size(); ++index) {
        if (expected[index].section_id != loaded[index].section_id ||
            expected[index].capacity != loaded[index].capacity) return false;
    }
    return true;
}
}

int main(int argc, char* argv[]) {
    if (argc > 3) {
        std::cerr << "Usage: ticket_http [demo-seats.json [snapshot.json]]\n";
        return 1;
    }
    auto service = argc == 1 ? make_demo_service() : TicketService{};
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
            const auto expected = service.sections();
            const auto loaded = service.load(snapshot);
            if (!loaded.ok || !same_inventory(expected, service.sections())) {
                std::cerr << "Invalid or incompatible snapshot: " << snapshot << '\n';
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
    std::mutex mutex;
    crow::SimpleApp app;
    app.exception_handler([](crow::response& response) {
        response = reply(500, "INTERNAL_ERROR");
    });

    CROW_ROUTE(app, "/api/sections")([&] {
        std::lock_guard lock(mutex);
        Json::list rows;
        for (const auto& section : service.sections()) {
            Json row;
            row["section_id"] = section.section_id;
            row["capacity"] = section.capacity;
            row["available"] = section.available;
            rows.push_back(std::move(row));
        }
        Json value;
        value["current_minute"] = service.current_minute();
        value["sections"] = std::move(rows);
        return reply(200, "OK", std::move(value));
    });

    CROW_ROUTE(app, "/api/holds").methods(crow::HTTPMethod::Post)
    ([&](const crow::request& request) {
        const auto body = crow::json::load(request.body);
        using Type = crow::json::type;
        if (!body || body.t() != Type::Object || !body.has("section_id") ||
            !body.has("customer_id") || body["section_id"].t() != Type::String ||
            body["customer_id"].t() != Type::String) {
            return reply(400, "INVALID_INPUT");
        }
        std::lock_guard lock(mutex);
        // Publish the updated demo state only after the snapshot has been written.
        std::optional<TicketService> pending;
        if (!snapshot.empty()) pending.emplace(service);
        auto& target = pending ? *pending : service;
        const auto result = target.create_hold(std::string(body["section_id"].s()),
                                               std::string(body["customer_id"].s()));
        if (!result.ok) return reply(hold_error_status(result.code), result.code);
        if (pending) {
            if (!pending->save(snapshot).ok) return reply(503, "SNAPSHOT_WRITE_FAILED");
            service = std::move(*pending);
        }
        return reply(201, result.code, hold_json(*result.value));
    });

    CROW_ROUTE(app, "/api/holds/<string>")([&](const std::string& input) {
        HoldId id = 0;
        const auto end = input.data() + input.size();
        const auto result = std::from_chars(input.data(), end, id);
        if (result.ec != std::errc{} || result.ptr != end || id <= 0) {
            return reply(400, "INVALID_INPUT");
        }
        std::lock_guard lock(mutex);
        const auto hold = service.lookup(id);
        if (!hold) return reply(404, "HOLD_NOT_FOUND");
        return reply(200, "OK", hold_json(*hold));
    });

    app.bindaddr("127.0.0.1").port(port).run();
}
