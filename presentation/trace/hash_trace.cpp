/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 29/12/2026
Nội dung: Chụp chuỗi từng ô và đếm nút qua HoldIndex::get như test_hash_table.cpp.
*/
#include "hold_index.hpp"

#include <cassert>
#include <iostream>

// Chỉ chương trình ghi trace được đọc các ô bên trong HoldIndex.
void frame(const HoldIndex& index, const char* op, std::initializer_list<HoldId> queries) {
    const auto count = index.buckets_.size();
    std::cout << "  {\"op\":\"" << op << "\",\"buckets\":[";
    for (std::size_t i = 0; i < count; ++i) {
        std::cout << (i ? ",[" : "[");
        bool first = true;
        for (const Hold& hold : index.buckets_[i]) {
            assert(HoldIndex::bucket_for(hold.hold_id, count) == i);
            std::cout << (first ? "" : ",") << hold.hold_id;
            first = false;
        }
        std::cout << ']';
    }
    std::cout << "],\"queries\":[";
    bool first = true;
    for (auto id : queries) {
        std::size_t visited;
        const auto result = index.get(id, visited);
        assert(bool(result) == (id != 27));
        assert(visited == (id == 1 || count == 32 ? 1 : 2));
        std::cout << (first ? "" : ",") << "{\"id\":" << id
                  << ",\"bucket\":" << HoldIndex::bucket_for(id, count)
                  << ",\"visited\":" << visited << ",\"found\":" << std::boolalpha << bool(result) << '}';
        first = false;
    }
    std::cout << "]}";
}

int main() {
    HoldIndex index;
    index.put({1, "A", "first", 0, 5, HoldStatus::HELD});
    index.put({14, "B", "second", 0, 5, HoldStatus::HELD});
    assert(index.buckets_.size() == 16);
    assert(HoldIndex::bucket_for(1, 16) == HoldIndex::bucket_for(14, 16));
    assert(HoldIndex::bucket_for(1, 16) == HoldIndex::bucket_for(27, 16));
    std::cout << "{\"frames\":[\n";
    frame(index, "lookup", {1, 14, 27});

    for (HoldId id = 2; id <= 11; ++id)
        index.put({id, "A", "other", 0, 5, HoldStatus::EXPIRED});
    index.put({1, "A", "first", 0, 5, HoldStatus::CONFIRMED});
    assert(index.size_ == 12 && index.buckets_.size() == 16);
    std::cout << ",\n";
    frame(index, "threshold", {14});

    index.put({12, "A", "last", 0, 5, HoldStatus::CANCELLED});
    assert(index.size_ == 13 && index.buckets_.size() == 32);
    assert(index.buckets_[HoldIndex::bucket_for(14, 32)].size() == 1);
    std::cout << ",\n";
    frame(index, "expand", {14});
    std::cout << "\n]}\n";
}
