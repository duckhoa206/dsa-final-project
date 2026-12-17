#include "hold_service.hpp"

namespace ticket {

void HoldService::finishHolding(Hold& h, State newState, Time now) {
    policy_.onLeaveHolding(h, expiry_);  // Eager: gỡ khỏi heap; Lazy: để đó
    if (newState == State::Cancelled) h.cancel(); else h.expire();
    releaser_.release(h, now);           // nhả đúng một vé, gọi hàng chờ của D
}

Result HoldService::confirm(const std::string& code, Time now) {
    Hold* h = lookup_.find(code);
    if (!h) return Result::NotFound;

    switch (h->state()) {
        case State::Confirmed: return Result::AlreadyDone;
        case State::Waiting:   // chưa có vé thì chưa xác nhận được
        case State::Cancelled:
        case State::Expired:   return Result::InvalidState;
        case State::Holding:   break;
    }

    if (h->isDue(now)) {  // tại hoặc sau hạn: từ chối, và cho hết hạn luôn
        finishHolding(*h, State::Expired, now);
        return Result::TooLate;
    }
    policy_.onLeaveHolding(*h, expiry_);
    h->confirm();
    return Result::Ok;
}

Result HoldService::cancel(const std::string& code, Time now) {
    Hold* h = lookup_.find(code);
    if (!h) return Result::NotFound;

    switch (h->state()) {
        case State::Cancelled:
        case State::Expired:   return Result::AlreadyDone;   // hủy lặp: không nhả thêm vé
        case State::Confirmed: return Result::InvalidState;  // đã mua rồi
        case State::Waiting:
            waiting_.remove(*h);  // gỡ khỏi hàng chờ của D; chưa cầm vé nên không nhả gì
            h->cancel();
            return Result::Ok;
        case State::Holding:
            finishHolding(*h, State::Cancelled, now);
            return Result::Ok;
    }
    return Result::InvalidState;
}

bool HoldService::onDeadline(Hold& h, Time now) {
    if (h.state() != State::Holding) return false;  // mục cũ: đã hủy/xác nhận từ trước -> không nhả vé
    if (!h.isDue(now)) return false;                // chưa đến hạn
    finishHolding(h, State::Expired, now);
    return true;
}

}  // namespace ticket
