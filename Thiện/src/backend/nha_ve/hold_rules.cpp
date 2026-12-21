/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 20/12/2026
Nội dung: Ghép quy tắc xác nhận, hủy và hết hạn của Nguyễn Ngọc Thiện vào lõi dùng chung
*/

#include "hold_rules.hpp"

#include <utility>

const char* hold_rejection(bool valid_input, bool customer_active, const int* available) {
    if (!valid_input) return "INVALID_INPUT";
    if (!available) return "UNKNOWN_SECTION";
    if (customer_active) return "CUSTOMER_ACTIVE";
    if (*available == 0) return "SECTION_FULL";
    return nullptr;
}

Outcome<Hold> confirm_hold(const Hold& hold, Minute now) {
    if (hold.status == HoldStatus::EXPIRED ||
        (hold.status == HoldStatus::HELD && hold.expires_at && *hold.expires_at <= now)) {
        return {false, "HOLD_EXPIRED", std::nullopt};
    }
    if (hold.status != HoldStatus::HELD || !hold.expires_at) {
        return {false, "INVALID_STATUS", std::nullopt};
    }
    auto confirmed = hold;
    confirmed.status = HoldStatus::CONFIRMED;
    return {true, "OK", std::move(confirmed)};
}

Outcome<Hold> close_hold(const Hold& hold, Minute now, HoldStatus status) {
    const bool holding = hold.status == HoldStatus::HELD && hold.expires_at.has_value();
    const bool due = holding && *hold.expires_at <= now;
    const bool can_cancel = status == HoldStatus::CANCELLED &&
                            (hold.status == HoldStatus::WAITING || (holding && !due));
    const bool can_expire = status == HoldStatus::EXPIRED && due;
    if (!can_cancel && !can_expire) return {false, "INVALID_STATUS", std::nullopt};
    auto closed = hold;
    closed.status = status;
    return {true, "OK", std::move(closed)};
}

#if 0
// Bản nháp mô hình riêng của C; lõi dùng chung chỉ gọi hold_rejection.

// ===================== Nhả vé và cập nhật sức chứa (phần của C) =====================

namespace ticket {

Inventory::Inventory(std::vector<int> capacities) : capacity_(std::move(capacities)), available_(capacity_) {
    for (int c : capacity_)
        if (c < 0) throw std::invalid_argument("suc chua < 0");
}

int Inventory::capacity(int section) const {
    if (!hasSection(section)) throw std::out_of_range("khu khong ton tai");
    return capacity_[static_cast<std::size_t>(section)];
}

int Inventory::available(int section) const {
    if (!hasSection(section)) throw std::out_of_range("khu khong ton tai");
    return available_[static_cast<std::size_t>(section)];
}

const int* Inventory::availablePtr(int section) const {
    return hasSection(section) ? &available_[static_cast<std::size_t>(section)] : nullptr;
}

bool Inventory::tryTake(int section) {
    if (!hasSection(section)) return false;
    int& a = available_[static_cast<std::size_t>(section)];
    if (a == 0) return false;
    --a;
    return true;
}

void Inventory::giveBack(int section) {
    if (!hasSection(section)) throw std::out_of_range("khu khong ton tai");
    std::size_t i = static_cast<std::size_t>(section);
    if (available_[i] >= capacity_[i]) throw std::logic_error("nha ve vuot suc chua");
    ++available_[i];
}

void TicketReleaser::grant(Hold& h, Time now) {
    h.startHolding(now);  // hạn của người từ hàng chờ tính từ lúc được cấp vé
    expiry_.track(h);
}

bool TicketReleaser::grantFromStock(Hold& h, Time now) {
    if (!stock_.tryTake(h.section())) return false;
    grant(h, now);
    return true;
}

Hold* TicketReleaser::release(Hold& ended, Time now) {
    if (!ended.giveUpTicket()) return nullptr;  // đã nhả rồi hoặc vé đã bán -> không nhả thêm

    if (Hold* next = waiting_.popFirst(ended.section())) {
        grant(*next, now);
        return next;
    }
    stock_.giveBack(ended.section());
    return nullptr;
}

}  // namespace ticket
#endif
