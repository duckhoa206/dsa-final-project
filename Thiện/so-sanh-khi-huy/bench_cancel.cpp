// So sánh hai cách xử lý lượt đã hủy:
//   Eager = gỡ ngay khỏi heap lúc hủy.
//   Lazy  = chỉ đổi trạng thái, dọn mục cũ khi truy vấn/tick.
// Cùng tập lượt giữ hợp lệ, cùng chuỗi hủy cho cả hai cách (README mục 1).
#include <chrono>
#include <cstdio>
#include <string>
#include <vector>

#include "xac_nhan_huy/HoldService.hpp"

using namespace ticket;
using Clock = std::chrono::steady_clock;

static double msSince(Clock::time_point t0) {
    return std::chrono::duration<double, std::milli>(Clock::now() - t0).count();
}

// Sắp xếp trộn (merge sort) tự cài: dùng để lấy trung vị các lần đo và để xếp thứ tự hủy theo hạn.
template <class T, class Less>
static void mergeSort(std::vector<T>& v, Less less) {
    if (v.size() < 2) return;
    std::vector<T> tmp(v.size());
    for (std::size_t w = 1; w < v.size(); w *= 2) {
        for (std::size_t lo = 0; lo < v.size(); lo += 2 * w) {
            std::size_t mid = std::min(lo + w, v.size()), hi = std::min(lo + 2 * w, v.size());
            std::size_t i = lo, j = mid, k = lo;
            while (i < mid && j < hi) tmp[k++] = less(v[j], v[i]) ? v[j++] : v[i++];  // ổn định
            while (i < mid) tmp[k++] = v[i++];
            while (j < hi) tmp[k++] = v[j++];
        }
        v.swap(tmp);
    }
}

static double median(std::vector<double> v) {
    mergeSort(v, [](double a, double b) { return a < b; });
    return v[v.size() / 2];
}

struct Lcg {  // bộ sinh số giả ngẫu nhiên cố định -> mọi lần chạy cùng dữ liệu
    std::uint64_t s;
    std::uint64_t next() {
        s = s * 6364136223846793005ULL + 1442695040888963407ULL;
        return s >> 33;
    }
};

struct Run {
    double cancelMs = 0, firstQueryUs = 0, drainMs = 0;
    std::size_t staleFirst = 0, heapAfterCancel = 0;
    std::vector<State> finalStates;
};

static Run runOnce(CancelMode mode, const std::vector<std::string>& codes, const std::vector<Time>& ttl,
                   const std::vector<std::size_t>& cancelIdx) {
    const std::size_t n = codes.size();
    HoldService svc(static_cast<int>(n), mode);
    for (std::size_t i = 0; i < n; ++i) svc.request(codes[i], ttl[i], 0);

    Run r;
    auto t0 = Clock::now();
    for (std::size_t i : cancelIdx) svc.cancel(codes[i], 0);
    r.cancelMs = msSince(t0);
    r.heapAfterCancel = svc.expirySize();

    Time next;
    t0 = Clock::now();
    svc.nextExpiry(next, &r.staleFirst);  // "truy vấn đầu tiên sau đợt hủy"
    r.firstQueryUs = msSince(t0) * 1000.0;

    t0 = Clock::now();
    svc.tick(1'000'000'000);  // cho mọi lượt còn lại hết hạn: dọn nốt mục cũ
    r.drainMs = msSince(t0);

    std::string why;
    if (!svc.checkInvariants(&why) || svc.available() != svc.capacity()) {
        std::printf("LOI bat bien: %s\n", why.c_str());
        std::exit(1);
    }
    for (const std::string& c : codes) r.finalStates.push_back(svc.lookup(c)->state());
    return r;
}

int main() {
    const std::size_t N = 200000;
    const int REPEAT = 5;

    std::vector<std::string> codes(N);
    std::vector<Time> ttl(N);
    Lcg rng{12345};
    for (std::size_t i = 0; i < N; ++i) {
        codes[i] = "VE" + std::to_string(i);
        ttl[i] = 1 + static_cast<Time>(rng.next() % 1'000'000);
    }

    // Thứ tự các lượt theo hạn tăng dần (cho kịch bản "hủy các lượt sắp hết hạn nhất").
    std::vector<std::size_t> byDeadline(N);
    for (std::size_t i = 0; i < N; ++i) byDeadline[i] = i;
    mergeSort(byDeadline, [&](std::size_t a, std::size_t b) { return ttl[a] < ttl[b]; });

    // Thứ tự ngẫu nhiên (Fisher–Yates).
    std::vector<std::size_t> shuffled(N);
    for (std::size_t i = 0; i < N; ++i) shuffled[i] = i;
    for (std::size_t i = N - 1; i > 0; --i) std::swap(shuffled[i], shuffled[rng.next() % (i + 1)]);

    std::printf("N = %zu lượt giữ, mỗi số liệu là trung vị của %d lần đo\n\n", N, REPEAT);
    std::printf("%-26s %-6s %9s %12s %14s %12s %10s\n", "kich ban", "cach", "huy(ms)", "truy van 1(us)",
                "muc cu don o TV1", "heap sau huy", "don not(ms)");

    struct Scenario { const char* name; const std::vector<std::size_t>* order; double frac; };
    const Scenario scenarios[] = {
        {"huy 10% ngau nhien", &shuffled, 0.10},
        {"huy 50% ngau nhien", &shuffled, 0.50},
        {"huy 90% ngau nhien", &shuffled, 0.90},
        {"huy 50% sap het han nhat", &byDeadline, 0.50},
    };

    for (const Scenario& sc : scenarios) {
        std::size_t k = static_cast<std::size_t>(N * sc.frac);
        std::vector<std::size_t> cancelIdx(sc.order->begin(), sc.order->begin() + k);

        Run first[2];
        std::vector<double> cm[2], qm[2], dm[2];
        for (int rep = 0; rep < REPEAT; ++rep) {
            for (int m = 0; m < 2; ++m) {
                Run r = runOnce(m == 0 ? CancelMode::Eager : CancelMode::Lazy, codes, ttl, cancelIdx);
                if (rep == 0) first[m] = r;
                cm[m].push_back(r.cancelMs);
                qm[m].push_back(r.firstQueryUs);
                dm[m].push_back(r.drainMs);
            }
        }
        // README mục 2: so kết quả TRƯỚC khi đo -> hai cách phải ra cùng trạng thái cuối.
        if (first[0].finalStates != first[1].finalStates) {
            std::printf("KET QUA KHONG KHOP o kich ban '%s'\n", sc.name);
            return 1;
        }
        for (int m = 0; m < 2; ++m)
            std::printf("%-26s %-6s %9.2f %12.2f %14zu %12zu %10.2f\n", m == 0 ? sc.name : "",
                        m == 0 ? "Eager" : "Lazy", median(cm[m]), median(qm[m]), first[m].staleFirst,
                        first[m].heapAfterCancel, median(dm[m]));
    }
    std::printf("\nKet qua cuoi cua hai cach KHOP o moi kich ban.\n");
    return 0;
}
