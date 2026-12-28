/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 28/12/2026
Nội dung: Luồng giữ vé trực tiếp cho đồ án Cấu trúc dữ liệu và Giải thuật
*/

#pragma once

#include <cstdint>
#include <optional>
#include <string>

using HoldId = std::int64_t;
using Minute = std::int64_t;

enum class HoldStatus { WAITING, HELD, CONFIRMED, CANCELLED, EXPIRED };

struct Hold {
    HoldId hold_id;
    std::string section_id;
    std::string customer_id;
    Minute created_at;
    std::optional<Minute> expires_at;
    HoldStatus status;
    // Mã bí mật để xác nhận hoặc hủy qua HTTP. Rỗng với lượt từ CLI và dữ liệu cũ.
    std::string access_token{};
};

template<class T>
struct Outcome {
    bool ok;
    const char* code;
    std::optional<T> value;
};

struct Release {
    Hold hold;
    std::optional<std::string> freed_section_id;
    std::optional<Hold> promoted;
};
