#include "hold_rules.hpp"

const char* hold_rejection(bool valid_input, bool customer_active, const int* available) {
    if (!valid_input) return "INVALID_INPUT";
    if (!available) return "UNKNOWN_SECTION";
    if (customer_active) return "CUSTOMER_ACTIVE";
    if (*available == 0) return "SECTION_FULL";
    return nullptr;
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
