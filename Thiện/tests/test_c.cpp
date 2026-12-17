// Kiểm thử của C: trạng thái, sức chứa, mốc hết hạn, nhả vé.
// Các lớp Fake* bên dưới CHỈ để test: giả lập phần tra cứu của A, heap/đồng hồ của B, hàng chờ của D.
// Biên dịch từ thư mục Thiện/ (xem lệnh trong hướng dẫn kèm theo):
//   g++ -std=c++17 -Wall -Wextra tests/test_c.cpp src/backend/nha_ve/hold_rules.cpp src/backend/xac_nhan_huy/hold_service.cpp -o test_c
#include <algorithm>
#include <cstdio>
#include <deque>
#include <memory>
#include <random>
#include <string>
#include <unordered_map>
#include <vector>

#include "../src/backend/xac_nhan_huy/hold_service.hpp"

using namespace ticket;

static int g_checks = 0, g_failed = 0;
#define CHECK(cond)                                                                  \
    do {                                                                             \
        ++g_checks;                                                                  \
        if (!(cond)) {                                                               \
            ++g_failed;                                                              \
            std::printf("  FAIL %s:%d  %s  [%s]\n", __FILE__, __LINE__, #cond, tag); \
        }                                                                            \
    } while (0)

// ---------------------------------------------------------------- đối tượng giả
struct FakeLookup : IHoldLookup {  // giả A
    std::unordered_map<std::string, std::unique_ptr<Hold>> m;
    Hold* add(const std::string& code, int section, Time ttl) {
        auto& slot = m[code];
        slot = std::make_unique<Hold>(code, section, ttl);
        return slot.get();
    }
    Hold* find(const std::string& code) const override {
        auto it = m.find(code);
        return it == m.end() ? nullptr : it->second.get();
    }
};

struct FakeWaiting : IWaitingList {  // giả D
    std::vector<std::deque<Hold*>> q;
    explicit FakeWaiting(std::size_t sections) : q(sections) {}
    void enqueue(Hold& h) { q[static_cast<std::size_t>(h.section())].push_back(&h); }
    Hold* popFirst(int s) override {
        auto& d = q[static_cast<std::size_t>(s)];
        if (d.empty()) return nullptr;
        Hold* h = d.front();
        d.pop_front();
        return h;
    }
    void remove(Hold& h) override {
        auto& d = q[static_cast<std::size_t>(h.section())];
        d.erase(std::find(d.begin(), d.end(), &h));
    }
    std::size_t size(int s) const { return q[static_cast<std::size_t>(s)].size(); }
    bool contains(const Hold& h) const {
        const auto& d = q[static_cast<std::size_t>(h.section())];
        return std::find(d.begin(), d.end(), &h) != d.end();
    }
};

struct FakeExpiry : IExpiryTracker {  // giả B (heap + đồng hồ)
    std::vector<Hold*> items;
    void track(Hold& h) override { items.push_back(&h); }
    void untrack(Hold& h) override {
        auto it = std::find(items.begin(), items.end(), &h);
        if (it != items.end()) items.erase(it);
    }
    struct Report { std::size_t expired = 0, stale = 0; };
    // Giả lập đồng hồ của B: lấy mọi mục đến hạn (deadline <= now) theo thứ tự hạn rồi báo cho C.
    Report tick(Time now, HoldService& svc) {
        Report r;
        for (;;) {
            auto best = items.end();
            for (auto it = items.begin(); it != items.end(); ++it)
                if ((*it)->deadline() <= now && (best == items.end() || (*it)->deadline() < (*best)->deadline()))
                    best = it;
            if (best == items.end()) break;
            Hold* h = *best;
            items.erase(best);
            if (svc.onDeadline(*h, now)) ++r.expired; else ++r.stale;
        }
        return r;
    }
};

// Bộ điều phối giả: ghép A, B, D, kho vé và C lại với nhau.
struct Rig {
    FakeLookup lookup;
    FakeWaiting waiting;
    FakeExpiry expiry;
    Inventory stock;
    TicketReleaser releaser;
    std::unique_ptr<ICancelPolicy> policy;
    HoldService svc;

    Rig(std::vector<int> caps, bool eager)
        : waiting(caps.size()),
          stock(caps),
          releaser(stock, waiting, expiry),
          policy(eager ? std::unique_ptr<ICancelPolicy>(new EagerCancelPolicy())
                       : std::unique_ptr<ICancelPolicy>(new LazyCancelPolicy())),
          svc(lookup, waiting, expiry, releaser, *policy) {}

    // Đặt giữ: còn vé thì Holding, hết vé thì xếp hàng chờ.
    void request(const std::string& code, int section, Time ttl, Time now) {
        Hold* h = lookup.add(code, section, ttl);
        if (!releaser.grantFromStock(*h, now)) waiting.enqueue(*h);
    }
    State st(const std::string& code) const { return lookup.find(code)->state(); }
    Time deadline(const std::string& code) const { return lookup.find(code)->deadline(); }
    int avail(int s) const { return stock.available(s); }

    // Các điều luôn phải đúng sau mỗi thao tác.
    bool invariants(std::string* why) const {
        auto fail = [&](const char* m) { if (why) *why = m; return false; };
        std::vector<long long> held(stock.hasSection(0) ? 8 : 0, 0), confirmed(held.size(), 0);
        std::size_t holding = 0;
        bool bad = false;
        const char* msg = "";
        for (const auto& kv : lookup.m) {
            const Hold& h = *kv.second;
            std::size_t s = static_cast<std::size_t>(h.section());
            if (h.hasTicket()) ++held[s];
            if (h.state() == State::Confirmed) ++confirmed[s];
            if (h.state() == State::Holding) ++holding;
            if ((h.state() == State::Holding) != h.hasTicket()) { bad = true; msg = "chi luot Holding moi cam ve"; }
            if ((h.state() == State::Waiting) != waiting.contains(h)) { bad = true; msg = "chi luot Waiting moi trong hang cho"; }
        }
        if (bad) return fail(msg);
        for (std::size_t s = 0; s < held.size(); ++s) {
            int si = static_cast<int>(s);
            if (!stock.hasSection(si)) break;
            if (stock.available(si) < 0 || stock.available(si) > stock.capacity(si)) return fail("available ngoai [0,capacity]");
            if (stock.available(si) + held[s] + confirmed[s] != stock.capacity(si)) return fail("khong bao toan ve");
            if (stock.available(si) > 0 && waiting.size(si) > 0) return fail("con ve ma van co nguoi cho");
        }
        // heap của B phải chứa mọi lượt đang Holding (Eager: chứa đúng bấy nhiêu; Lazy: có thể thừa mục cũ)
        std::size_t trackedHolding = 0;
        for (Hold* h : expiry.items) if (h->state() == State::Holding) ++trackedHolding;
        if (trackedHolding != holding) return fail("co luot Holding khong nam trong heap");
        if (dynamic_cast<EagerCancelPolicy*>(policy.get()) && expiry.items.size() != holding)
            return fail("Eager ma heap con muc cu");
        return true;
    }
};

// ---------------------------------------------------------------- test (chạy cho cả Eager và Lazy)
static void testConfirmBeforeDeadline(bool eager, const char* tag) {
    Rig r({2}, eager);
    r.request("A", 0, 10, 0);  // hạn = 10
    CHECK(r.avail(0) == 1);
    CHECK(r.svc.confirm("A", 9) == Result::Ok);  // trước hạn
    CHECK(r.st("A") == State::Confirmed);
    CHECK(r.svc.confirm("A", 9) == Result::AlreadyDone);
    CHECK(r.expiry.tick(100, r.svc).expired == 0);  // đã bán thì không bao giờ hết hạn
    CHECK(r.avail(0) == 1);                         // vé đã bán không được trả lại kho
    CHECK(r.invariants(nullptr));
}

static void testConfirmAtDeadlineRejected(bool eager, const char* tag) {
    Rig r({1}, eager);
    r.request("A", 0, 10, 0);
    CHECK(r.svc.confirm("A", 10) == Result::TooLate);  // ĐÚNG tại hạn: từ chối
    CHECK(r.st("A") == State::Expired);
    CHECK(r.avail(0) == 1);                             // vé trả đúng một lần
    CHECK(r.svc.confirm("A", 11) == Result::InvalidState);
    CHECK(r.invariants(nullptr));
}

static void testConfirmAfterDeadlineRejected(bool eager, const char* tag) {
    Rig r({1}, eager);
    r.request("A", 0, 10, 0);
    CHECK(r.svc.confirm("A", 50) == Result::TooLate);
    CHECK(r.st("A") == State::Expired && r.avail(0) == 1);
    CHECK(r.expiry.tick(100, r.svc).expired == 0);      // mục hạn cũ đến sau: không nhả thêm
    CHECK(r.avail(0) == 1);
    CHECK(r.invariants(nullptr));
}

static void testCancelHolding(bool eager, const char* tag) {
    Rig r({3}, eager);
    r.request("A", 0, 10, 0);
    CHECK(r.avail(0) == 2);
    CHECK(r.svc.cancel("A", 1) == Result::Ok);
    CHECK(r.st("A") == State::Cancelled);
    CHECK(r.avail(0) == 3);
    CHECK(r.svc.cancel("zzz", 1) == Result::NotFound);
    CHECK(r.invariants(nullptr));
}

static void testCancelTwice(bool eager, const char* tag) {
    Rig r({3}, eager);
    r.request("A", 0, 10, 0);
    CHECK(r.svc.cancel("A", 1) == Result::Ok);
    CHECK(r.svc.cancel("A", 2) == Result::AlreadyDone);  // hủy lặp
    CHECK(r.avail(0) == 3);                              // không nhả thêm
    CHECK(r.invariants(nullptr));
}

static void testCancelThenOldDeadline(bool eager, const char* tag) {
    // Ca then chốt: lượt đã hủy, đến hạn cũ không được nhả thêm vé.
    Rig r({1}, eager);
    r.request("A", 0, 10, 0);
    r.svc.cancel("A", 5);
    CHECK(r.avail(0) == 1);
    FakeExpiry::Report rep = r.expiry.tick(100, r.svc);
    CHECK(rep.expired == 0);
    CHECK(r.avail(0) == 1);  // nhả đôi sẽ ném lỗi hoặc thành 2
    CHECK(r.st("A") == State::Cancelled);
    CHECK(rep.stale == (eager ? 0u : 1u));  // Eager đã gỡ từ lúc hủy; Lazy dọn mục cũ ở đây
    CHECK(r.invariants(nullptr));
}

static void testCancelWaiting(bool eager, const char* tag) {
    Rig r({1}, eager);
    r.request("A", 0, 10, 0);  // Holding
    r.request("B", 0, 10, 0);  // Waiting
    r.request("C", 0, 10, 0);  // Waiting
    CHECK(r.waiting.size(0) == 2);
    CHECK(r.svc.cancel("B", 1) == Result::Ok);  // hủy người GIỮA hàng
    CHECK(r.st("B") == State::Cancelled && !r.waiting.contains(*r.lookup.find("B")));
    CHECK(r.avail(0) == 0);                     // hủy lượt chờ không đụng tới vé
    CHECK(r.svc.cancel("A", 2) == Result::Ok);  // vé phải sang C, không phải B
    CHECK(r.st("C") == State::Holding && r.deadline("C") == 12);
    CHECK(r.svc.confirm("B", 3) == Result::InvalidState);
    CHECK(r.invariants(nullptr));
}

static void testFifoAndSections(bool eager, const char* tag) {
    Rig r({1, 1}, eager);  // hai khu, mỗi khu 1 vé
    r.request("A0", 0, 10, 0);
    r.request("B0", 0, 10, 0);  // chờ khu 0
    r.request("C0", 0, 10, 0);  // chờ khu 0
    r.request("A1", 1, 10, 0);
    r.request("B1", 1, 10, 0);  // chờ khu 1
    r.svc.cancel("A0", 1);
    CHECK(r.st("B0") == State::Holding && r.st("C0") == State::Waiting);  // đúng thứ tự vào trước ra trước
    CHECK(r.st("B1") == State::Waiting);                                   // khu 1 không bị ảnh hưởng
    r.svc.cancel("B0", 2);
    CHECK(r.st("C0") == State::Holding);
    r.svc.cancel("A1", 3);
    CHECK(r.st("B1") == State::Holding);
    r.svc.cancel("C0", 4);
    CHECK(r.avail(0) == 1 && r.avail(1) == 0);
    CHECK(r.invariants(nullptr));
}

static void testExpiryPromotesWaiter(bool eager, const char* tag) {
    Rig r({1}, eager);
    r.request("A", 0, 10, 0);  // hạn 10
    r.request("B", 0, 5, 0);   // chờ
    CHECK(r.expiry.tick(9, r.svc).expired == 0);
    CHECK(r.expiry.tick(10, r.svc).expired == 1);  // tại hạn là hết hạn
    CHECK(r.st("A") == State::Expired && r.st("B") == State::Holding);
    CHECK(r.deadline("B") == 15);  // 10 + 5: hạn tính từ lúc được cấp vé
    CHECK(r.expiry.tick(15, r.svc).expired == 1);
    CHECK(r.avail(0) == 1);
    CHECK(r.invariants(nullptr));
}

static void testLookupOldCodes(bool eager, const char* tag) {
    Rig r({1}, eager);
    r.request("A", 0, 10, 0);
    r.svc.cancel("A", 1);
    r.request("B", 0, 5, 2);
    r.expiry.tick(50, r.svc);
    CHECK(r.lookup.find("A") != nullptr && r.lookup.find("A")->state() == State::Cancelled);
    CHECK(r.lookup.find("B") != nullptr && r.lookup.find("B")->state() == State::Expired);
    CHECK(r.lookup.find("X") == nullptr);
    CHECK(r.svc.confirm("A", 60) == Result::InvalidState);  // mã cũ tra được nhưng không dùng lại được
}

static void testConfirmedCannotCancel(bool eager, const char* tag) {
    Rig r({1}, eager);
    r.request("A", 0, 10, 0);
    r.svc.confirm("A", 1);
    CHECK(r.svc.cancel("A", 2) == Result::InvalidState);
    CHECK(r.expiry.tick(100, r.svc).expired == 0);
    CHECK(r.st("A") == State::Confirmed && r.avail(0) == 0);
    CHECK(r.invariants(nullptr));
}

static void testOnDeadlineEarly(bool eager, const char* tag) {
    Rig r({1}, eager);
    r.request("A", 0, 10, 0);
    CHECK(!r.svc.onDeadline(*r.lookup.find("A"), 5));  // chưa đến hạn: không làm gì
    CHECK(r.st("A") == State::Holding && r.avail(0) == 0);
}

// ---------------------------------------------------------------- test từng lớp
static void testHoldRules(bool, const char* tag) {
    Hold h("x", 0, 10);
    CHECK(h.state() == State::Waiting && !h.hasTicket());
    bool threw = false;
    try { h.confirm(); } catch (const std::logic_error&) { threw = true; }
    CHECK(threw);  // Waiting không được confirm
    h.startHolding(5);
    CHECK(h.state() == State::Holding && h.hasTicket() && h.deadline() == 15);
    CHECK(!h.isDue(14) && h.isDue(15) && h.isDue(16));
    CHECK(h.giveUpTicket() == true && h.giveUpTicket() == false);  // chỉ nhả được một lần
    h.expire();
    threw = false;
    try { h.cancel(); } catch (const std::logic_error&) { threw = true; }
    CHECK(threw);  // Expired không được cancel
}

static void testInventory(bool, const char* tag) {
    Inventory inv({2, 0});
    CHECK(inv.availablePtr(0) != nullptr && *inv.availablePtr(0) == 2);
    CHECK(inv.availablePtr(5) == nullptr && inv.availablePtr(-1) == nullptr);  // khu không tồn tại
    CHECK(inv.tryTake(0) && inv.tryTake(0) && !inv.tryTake(0));
    CHECK(!inv.tryTake(1));  // khu sức chứa 0
    CHECK(!inv.tryTake(9));
    inv.giveBack(0);
    inv.giveBack(0);
    bool threw = false;
    try { inv.giveBack(0); } catch (const std::logic_error&) { threw = true; }
    CHECK(threw);  // trả quá sức chứa = nhả đôi
    threw = false;
    try { inv.giveBack(9); } catch (const std::out_of_range&) { threw = true; }
    CHECK(threw);
    threw = false;
    try { Inventory bad({-1}); } catch (const std::invalid_argument&) { threw = true; }
    CHECK(threw);
}

static void testHoldRejection(bool, const char* tag) {  // hàm có sẵn trong repo, ghép với Inventory
    Inventory inv({1});
    CHECK(hold_rejection(true, false, inv.availablePtr(0)) == nullptr);
    CHECK(std::string(hold_rejection(false, false, inv.availablePtr(0))) == "INVALID_INPUT");
    CHECK(std::string(hold_rejection(true, false, inv.availablePtr(7))) == "UNKNOWN_SECTION");
    CHECK(std::string(hold_rejection(true, true, inv.availablePtr(0))) == "CUSTOMER_ACTIVE");
    inv.tryTake(0);
    CHECK(std::string(hold_rejection(true, false, inv.availablePtr(0))) == "SECTION_FULL");
    inv.giveBack(0);
    CHECK(hold_rejection(true, false, inv.availablePtr(0)) == nullptr);  // nhả vé xong lại giữ được
}

static void testReleaseAtMostOnce(bool, const char* tag) {
    FakeLookup lk;
    FakeWaiting wq(1);
    FakeExpiry ex;
    Inventory inv({2});
    TicketReleaser rel(inv, wq, ex);
    Hold* h = lk.add("a", 0, 10);
    CHECK(rel.grantFromStock(*h, 0));
    CHECK(inv.available(0) == 1);
    ex.untrack(*h);
    h->cancel();
    CHECK(rel.release(*h, 1) == nullptr && inv.available(0) == 2);
    CHECK(rel.release(*h, 2) == nullptr && inv.available(0) == 2);  // lần 2: không làm gì
}

// Cùng một chuỗi thao tác ngẫu nhiên chạy trên Eager và Lazy: sau MỖI bước các điều bất biến
// phải đúng và hai cách phải cho cùng kết quả.
static void testRandomDifferential(bool, const char* tag) {
    (void)tag;
    for (unsigned seed = 1; seed <= 20; ++seed) {
        std::mt19937 rng(seed);
        Rig eager({3, 2}, true), lazy({3, 2}, false);
        std::vector<std::string> codes;
        Time now = 0;
        bool ok = true;
        std::string why;
        for (int step = 0; step < 3000 && ok; ++step) {
            now += rng() % 3;
            int op = rng() % 10;
            Result a = Result::Ok, b = Result::Ok;
            if (op < 3 || codes.empty()) {
                std::string c = "T" + std::to_string(codes.size());
                int section = static_cast<int>(rng() % 2);
                Time ttl = 1 + rng() % 12;
                codes.push_back(c);
                eager.request(c, section, ttl, now);
                lazy.request(c, section, ttl, now);
            } else if (op < 5) {
                const std::string& c = codes[rng() % codes.size()];
                a = eager.svc.confirm(c, now);
                b = lazy.svc.confirm(c, now);
            } else if (op < 8) {
                const std::string& c = codes[rng() % codes.size()];
                a = eager.svc.cancel(c, now);
                b = lazy.svc.cancel(c, now);
            } else {
                eager.expiry.tick(now, eager.svc);
                lazy.expiry.tick(now, lazy.svc);
            }
            ok = (a == b) && eager.avail(0) == lazy.avail(0) && eager.avail(1) == lazy.avail(1) &&
                 eager.invariants(&why) && lazy.invariants(&why);
            for (const std::string& c : codes) ok = ok && eager.st(c) == lazy.st(c);
        }
        ++g_checks;
        if (!ok) {
            ++g_failed;
            std::printf("  FAIL random seed=%u (%s)\n", seed, why.c_str());
        }
    }
}

struct TestCase {
    const char* name;
    void (*fn)(bool, const char*);
    bool perMode;
};

int main() {
    const TestCase tests[] = {
        {"xac nhan truoc han", testConfirmBeforeDeadline, true},
        {"xac nhan DUNG tai han bi tu choi", testConfirmAtDeadlineRejected, true},
        {"xac nhan sau han bi tu choi", testConfirmAfterDeadlineRejected, true},
        {"huy luot dang giu -> nha ve", testCancelHolding, true},
        {"huy lap khong nha them ve", testCancelTwice, true},
        {"huy roi toi han cu khong nha them ve", testCancelThenOldDeadline, true},
        {"huy luot dang cho (giua hang)", testCancelWaiting, true},
        {"hang cho FIFO theo tung khu", testFifoAndSections, true},
        {"het han goi nguoi cho, han moi", testExpiryPromotesWaiter, true},
        {"tra lai ma cu", testLookupOldCodes, true},
        {"da xac nhan khong huy/het han", testConfirmedCannotCancel, true},
        {"onDeadline khi chua toi han", testOnDeadlineEarly, true},
        {"Hold: luat chuyen trang thai", testHoldRules, false},
        {"Inventory: suc chua theo khu", testInventory, false},
        {"hold_rejection (co san) + Inventory", testHoldRejection, false},
        {"TicketReleaser: nha toi da mot ve", testReleaseAtMostOnce, false},
        {"ngau nhien: Eager == Lazy + bat bien", testRandomDifferential, false},
    };

    for (const TestCase& t : tests) {
        int before = g_failed;
        try {
            if (t.perMode) {
                t.fn(true, "Eager");
                t.fn(false, "Lazy");
            } else {
                t.fn(true, "-");
            }
        } catch (const std::exception& e) {
            ++g_failed;
            std::printf("  EXCEPTION trong '%s': %s\n", t.name, e.what());
        }
        std::printf("[%s] %s\n", g_failed == before ? " OK " : "FAIL", t.name);
    }
    std::printf("\n%d kiem tra, %d loi\n", g_checks, g_failed);
    return g_failed ? 1 : 0;
}
