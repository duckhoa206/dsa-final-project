/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 28/12/2026
Nội dung: Đối chiếu lõi giữ vé với mô hình quét tuyến tính trên chuỗi thao tác ngẫu nhiên
*/

#include "ticket_service.hpp"

#include <algorithm>
#include <cstdlib>
#include <iostream>
#include <random>
#include <string>

namespace {

// Mô hình tham chiếu: chỉ một vector, mọi truy vấn đều quét tuyến tính.
// Hàng chờ FIFO suy ra từ thứ tự mã, vì mã tăng theo thứ tự đăng ký.
struct Model {
    std::vector<Hold> holds;
    std::map<std::string, int> capacity{{"A", 3}, {"B", 2}};
    Minute now = 0;

    int used(const std::string& section) const {
        int count = 0;
        for (const auto& hold : holds) {
            count += hold.section_id == section &&
                     (hold.status == HoldStatus::HELD || hold.status == HoldStatus::CONFIRMED);
        }
        return count;
    }

    bool active(const std::string& customer) const {
        for (const auto& hold : holds) {
            if (hold.customer_id == customer && hold.status != HoldStatus::CANCELLED &&
                hold.status != HoldStatus::EXPIRED) return true;
        }
        return false;
    }

    void promote(const std::string& section, Minute at) {
        for (auto& hold : holds) {
            if (hold.section_id == section && hold.status == HoldStatus::WAITING) {
                hold.status = HoldStatus::HELD;
                hold.expires_at = at + 5;
                return;
            }
        }
    }

    const Hold* next_expiring() const {
        const Hold* best = nullptr;
        for (const auto& hold : holds) {
            if (hold.status == HoldStatus::HELD && (!best || *hold.expires_at < *best->expires_at)) best = &hold;
        }
        return best;
    }

    std::string create(bool wait, const std::string& section, const std::string& customer) {
        if (!capacity.count(section)) return "UNKNOWN_SECTION";
        if (active(customer)) return "CUSTOMER_ACTIVE";
        const bool full = used(section) == capacity.at(section);
        if (!wait && full) return "SECTION_FULL";
        if (wait && !full) return "SECTION_HAS_SPACE";
        holds.push_back({static_cast<HoldId>(holds.size()) + 1, section, customer, now,
                         wait ? std::optional<Minute>{} : now + 5,
                         wait ? HoldStatus::WAITING : HoldStatus::HELD});
        return "OK";
    }

    std::string confirm(HoldId id) {
        if (id <= 0) return "INVALID_INPUT";
        if (id > static_cast<HoldId>(holds.size())) return "HOLD_NOT_FOUND";
        auto& hold = holds[id - 1];
        if (hold.status == HoldStatus::EXPIRED) return "HOLD_EXPIRED";
        if (hold.status != HoldStatus::HELD) return "INVALID_STATUS";
        hold.status = HoldStatus::CONFIRMED;
        return "OK";
    }

    std::string cancel(HoldId id) {
        if (id <= 0) return "INVALID_INPUT";
        if (id > static_cast<HoldId>(holds.size())) return "HOLD_NOT_FOUND";
        auto& hold = holds[id - 1];
        if (hold.status == HoldStatus::WAITING) {
            hold.status = HoldStatus::CANCELLED;
            return "OK";
        }
        if (hold.status != HoldStatus::HELD) return "INVALID_STATUS";
        hold.status = HoldStatus::CANCELLED;
        const auto section = hold.section_id;
        promote(section, now);
        return "OK";
    }

    std::string advance(Minute to) {
        if (to < now) return "CLOCK_BACKWARD";
        std::vector<HoldId> due;
        for (const auto& hold : holds) {
            if (hold.status == HoldStatus::HELD && *hold.expires_at <= to) due.push_back(hold.hold_id);
        }
        std::stable_sort(due.begin(), due.end(), [&](HoldId a, HoldId b) {
            return *holds[a - 1].expires_at < *holds[b - 1].expires_at;
        });
        for (const auto id : due) {
            holds[id - 1].status = HoldStatus::EXPIRED;
            const auto section = holds[id - 1].section_id;
            promote(section, to);
        }
        now = to;
        return "OK";
    }
};

bool same_hold(const Hold& a, const Hold& b) {
    return a.hold_id == b.hold_id && a.section_id == b.section_id && a.customer_id == b.customer_id &&
           a.created_at == b.created_at && a.expires_at == b.expires_at && a.status == b.status;
}

bool same_state(const Model& model, const TicketService& service) {
    if (service.current_minute() != model.now) return false;
    for (const auto& expected : model.holds) {
        const auto actual = service.lookup(expected.hold_id);
        if (!actual || !same_hold(expected, *actual)) return false;
    }
    const auto* expected_next = model.next_expiring();
    const auto actual_next = service.next_expiring();
    if (!!expected_next != !!actual_next) return false;
    if (expected_next && !same_hold(*expected_next, *actual_next)) return false;
    for (const auto& section : service.sections()) {
        if (section.available != model.capacity.at(section.section_id) - model.used(section.section_id)) return false;
    }
    return true;
}

// Số liệu tổng quan phải khớp với việc đếm lại trên mô hình.
bool same_overview(const Model& model, const TicketService& service) {
    const auto overview = service.overview(8);
    const auto count = [&](const std::string& section, HoldStatus status) {
        return std::count_if(model.holds.begin(), model.holds.end(), [&](const Hold& hold) {
            return (section.empty() || hold.section_id == section) && hold.status == status;
        });
    };
    if (overview.sections.size() != model.capacity.size()) return false;
    for (const auto& summary : overview.sections) {
        const auto& id = summary.section.section_id;
        if (summary.held != count(id, HoldStatus::HELD) || summary.confirmed != count(id, HoldStatus::CONFIRMED) ||
            summary.waiting != count(id, HoldStatus::WAITING) ||
            summary.section.capacity != summary.section.available + summary.held + summary.confirmed) return false;
    }
    if (overview.cancelled != count("", HoldStatus::CANCELLED) ||
        overview.expired != count("", HoldStatus::EXPIRED)) return false;
    if (overview.recent.size() != std::min<std::size_t>(8, model.holds.size())) return false;
    for (std::size_t index = 0; index < overview.recent.size(); ++index) {
        if (!same_hold(overview.recent[index], model.holds[model.holds.size() - 1 - index])) return false;
    }
    return true;
}

}

int main() {
    const std::filesystem::path path = "reference_model.json";
    constexpr unsigned seeds = 200;
    constexpr int steps = 250;

    for (unsigned seed = 1; seed <= seeds; ++seed) {
        std::mt19937 random(seed);
        Model model;
        TicketService service;
        service.configure_section("A", 3);
        service.configure_section("B", 2);

        for (int step = 0; step < steps; ++step) {
            std::string expected, actual;
            const std::string section = random() % 20 == 0 ? "Z" : (random() % 2 ? "A" : "B");
            const std::string customer = "c" + std::to_string(random() % 14);
            const auto id = static_cast<HoldId>(random() % (model.holds.size() + 3));

            switch (random() % 8) {
                case 0:
                case 1:
                    expected = model.create(false, section, customer);
                    actual = service.create_hold(section, customer).code;
                    break;
                case 2:
                case 3:
                    expected = model.create(true, section, customer);
                    actual = service.join_waitlist(section, customer).code;
                    break;
                case 4:
                    expected = model.confirm(id);
                    actual = service.confirm(id).code;
                    break;
                case 5:
                    expected = model.cancel(id);
                    actual = service.cancel(id).code;
                    break;
                case 6: {
                    const auto to = model.now + static_cast<Minute>(random() % 5) - 1;
                    expected = model.advance(to);
                    actual = service.advance_clock(to).code;
                    break;
                }
                default:
                    // Thỉnh thoảng lưu rồi nạp vào đối tượng mới, trạng thái phải giữ nguyên.
                    if (random() % 8 == 0) {
                        expected = "OK";
                        actual = service.save(path).code;
                        if (actual == "OK") {
                            TicketService restored;
                            actual = restored.load(path).code;
                            if (actual == "OK") service = restored;
                        }
                    }
            }

            if (expected != actual || !same_state(model, service) || !same_overview(model, service)) {
                std::cerr << "Lệch tại seed " << seed << ", bước " << step << ": mô hình=" << expected
                          << ", lõi=" << actual << '\n';
                return EXIT_FAILURE;
            }
        }
    }
    std::cout << "OK: " << seeds * steps << " bước khớp mô hình tham chiếu\n";
}
