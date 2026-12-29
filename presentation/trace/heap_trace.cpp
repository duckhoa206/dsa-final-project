/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Ghi các khung heap của slide 5 và đối chiếu với API của ExpiryIndex.
*/

#include "expiry_index.hpp"

#include <cstdlib>
#include <iomanip>
#include <iostream>
#include <stdexcept>
#include <string>

struct ExpiryIndexTestAccess {
    ExpiryIndex index;
    ExpiryIndex reference;

    void check() const {
        if (index.heap_ != reference.heap_ || index.positions_ != reference.positions_) {
            throw std::logic_error("Heap hoặc chỉ mục vị trí khác kết quả remove().");
        }
    }

    void frame(const std::string& op, const std::vector<HoldId>& active,
               const std::string& note) const {
        std::cout << (op == "start" ? "" : ",\n") << "  {\"op\":" << std::quoted(op)
                  << ",\"heap\":[";
        for (std::size_t i = 0; i < index.heap_.size(); ++i) {
            const auto [minute, id] = index.heap_[i];
            if (index.positions_.at(id) != i) throw std::logic_error("Sai vị trí trong heap.");
            std::cout << (i ? "," : "") << '[' << minute << ',' << id << ']';
        }
        std::cout << "],\"active\":[";
        for (std::size_t i = 0; i < active.size(); ++i) {
            std::cout << (i ? "," : "") << active[i];
        }
        std::cout << "],\"note\":" << std::quoted(note) << '}';
    }

    // Tách riêng lần gỡ ở giữa để chụp cả lúc heap chưa được vun lại.
    void trace_cancel(HoldId id) {
        const auto pos = index.positions_.at(id);
        const auto last = index.heap_.size() - 1;
        const auto moved = index.heap_.back().second;
        frame("find", {id}, "Tra chỉ mục của #" + std::to_string(id) +
              " được vị trí " + std::to_string(pos) + " trong mảng.");
        index.swap_nodes(pos, last);
        frame("swap", {id, moved}, "Đổi chỗ #" + std::to_string(id) +
              " với #" + std::to_string(moved) + " ở cuối mảng.");
        index.heap_.pop_back();
        index.positions_.erase(id);
        frame("pop_back", {moved}, "Bỏ #" + std::to_string(id) + " và xóa vị trí của nó.");

        // Trong ví dụ này, phần tử chuyển đến lớn hơn cha.
        index.sift_down(pos);
        if (!reference.remove(id)) throw std::logic_error("Thiếu mã cần hủy.");
        check();
        frame("sift", {moved, index.heap_[pos].second},
              "Vun xuống, đổi chỗ với nút con có hạn sớm hơn.");
    }

    void trace_due(Minute limit) {
        auto batch = reference;
        std::vector<HoldId> due;
        while (const auto top = index.peek()) {
            const auto [minute, id] = *top;
            const auto label = "#" + std::to_string(id);
            if (minute > limit) {
                frame("peek", {id}, label + " đến hạn ở phút " + std::to_string(minute) +
                      ", sau mốc " + std::to_string(limit) + " nên dừng.");
                break;
            }
            frame("peek", {id}, "Đỉnh " + label + " đến hạn ở phút " + std::to_string(minute) + ".");
            if (!index.remove(id) || !reference.remove(id)) throw std::logic_error("Không gỡ được đỉnh.");
            check();
            due.push_back(id);
            frame("pop", {id}, "Lấy " + label + " ra và vun lại heap.");
        }
        if (batch.pop_due(limit) != due || batch.heap_ != index.heap_ ||
            batch.positions_ != index.positions_) {
            throw std::logic_error("Các lượt đến hạn khác kết quả pop_due().");
        }
    }
};

int main() try {
    ExpiryIndexTestAccess trace;
    const ExpiryIndex::Entry entries[] = {
        {5, 1}, {5, 3}, {7, 4}, {9, 6}, {8, 7}, {12, 8}, {10, 9}
    };
    for (const auto& [minute, id] : entries) {
        trace.index.add(id, minute);
        trace.reference.add(id, minute);
    }
    std::cout << "{\"frames\":[\n";
    trace.frame("start", {1, 3}, "Cùng hạn ở phút 5, #1 đứng trước #3 vì có mã nhỏ hơn.");
    trace.trace_cancel(3);
    trace.trace_due(8);
    std::cout << "\n]}\n";
    return std::cout.flush() ? EXIT_SUCCESS : EXIT_FAILURE;
} catch (const std::exception& error) {
    std::cerr << error.what() << '\n';
    return EXIT_FAILURE;
}
