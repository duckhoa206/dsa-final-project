/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 14/12/2026
Nội dung: Luồng giữ vé trực tiếp cho đồ án Cấu trúc dữ liệu và Giải thuật
*/

#include "ticket_service.hpp"

#include <crow.h>

#include <charconv>
#include <mutex>
#include <string_view>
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
    // Endpoint của mốc này chỉ tạo và tra lượt HELD.
    value["status"] = "HELD";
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
}

int main() {
    auto service = make_demo_service();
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
        const auto result = service.create_hold(std::string(body["section_id"].s()),
                                                std::string(body["customer_id"].s()));
        if (!result.ok) return reply(hold_error_status(result.code), result.code);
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

    app.bindaddr("127.0.0.1").port(8080).run();
}
