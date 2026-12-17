#pragma once
// Xác nhận và hủy lượt giữ (phần của C).
//
//   Holding ──confirm (trước hạn)──► Confirmed
//   Holding ──cancel───────────────► Cancelled   (gọi luồng nhả vé)
//   Holding ──đến hạn──────────────► Expired     (gọi luồng nhả vé)
//   Waiting ──cancel───────────────► Cancelled   (không có vé nên không nhả)
//
// Quy ước hạn: xác nhận chỉ được khi now < deadline. TẠI hoặc SAU hạn thì từ chối.
#include <string>

#include "../nha_ve/hold_rules.hpp"

namespace ticket {

enum class Result {
    Ok,
    NotFound,      // không có mã này
    AlreadyDone,   // thao tác lặp (xác nhận/hủy lần 2): vô hại, không đổi gì
    InvalidState,  // trạng thái hiện tại không cho làm việc này
    TooLate        // xác nhận tại hoặc sau hạn: bị từ chối, lượt chuyển sang Expired
};

inline const char* toString(Result r) {
    switch (r) {
        case Result::Ok:           return "Ok";
        case Result::NotFound:     return "NotFound";
        case Result::AlreadyDone:  return "AlreadyDone";
        case Result::InvalidState: return "InvalidState";
        case Result::TooLate:      return "TooLate";
    }
    return "?";
}

// A: tra cứu bản ghi theo mã. Bản ghi hủy/hết hạn vẫn phải tra lại được (tra lại mã cũ).
class IHoldLookup {
public:
    virtual ~IHoldLookup() = default;
    virtual Hold* find(const std::string& code) const = 0;  // nullptr nếu không có
};

// Hai cách xử lý mục của một lượt khi nó rời trạng thái Holding (hủy hoặc xác nhận).
class ICancelPolicy {
public:
    virtual ~ICancelPolicy() = default;
    virtual void onLeaveHolding(Hold& h, IExpiryTracker& expiry) = 0;
    virtual const char* name() const = 0;
};

// Gỡ NGAY khỏi heap của B. Hủy tốn O(log n), heap luôn sạch.
class EagerCancelPolicy : public ICancelPolicy {
public:
    void onLeaveHolding(Hold& h, IExpiryTracker& expiry) override { expiry.untrack(h); }
    const char* name() const override { return "Eager"; }
};

// Không gỡ: mục cũ nằm lại heap, bị dọn khi truy vấn. Hủy tốn O(1).
class LazyCancelPolicy : public ICancelPolicy {
public:
    void onLeaveHolding(Hold&, IExpiryTracker&) override {}
    const char* name() const override { return "Lazy"; }
};

class HoldService {
public:
    HoldService(IHoldLookup& lookup, IWaitingList& waiting, IExpiryTracker& expiry, TicketReleaser& releaser,
                ICancelPolicy& policy)
        : lookup_(lookup), waiting_(waiting), expiry_(expiry), releaser_(releaser), policy_(policy) {}

    Result confirm(const std::string& code, Time now);
    Result cancel(const std::string& code, Time now);

    // Đồng hồ của B gọi khi lấy ra một mục đã đến hạn trong heap.
    // Trả true nếu lượt THẬT SỰ hết hạn (và đã nhả vé). Trả false nếu đó là mục cũ
    // (lượt đã hủy/xác nhận từ trước) hoặc chưa đến hạn: khi đó không đổi gì, không nhả vé.
    bool onDeadline(Hold& h, Time now);

private:
    void finishHolding(Hold& h, State newState, Time now);  // lượt đang Holding kết thúc + nhả vé

    IHoldLookup& lookup_;
    IWaitingList& waiting_;
    IExpiryTracker& expiry_;
    TicketReleaser& releaser_;
    ICancelPolicy& policy_;
};

}  // namespace ticket
