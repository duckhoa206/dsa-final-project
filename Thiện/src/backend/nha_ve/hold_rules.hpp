/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 20/12/2026
Nội dung: Điểm nối quy tắc nghiệp vụ của Nguyễn Ngọc Thiện với lõi dùng chung
*/

#pragma once

#include "hold.hpp"

// available rỗng khi khu không tồn tại.
const char* hold_rejection(bool valid_input, bool customer_active, const int* available);

Outcome<Hold> confirm_hold(const Hold& hold, Minute now);
Outcome<Hold> close_hold(const Hold& hold, Minute now, HoldStatus status);
