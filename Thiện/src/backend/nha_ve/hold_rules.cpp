#include "hold_rules.hpp"

const char* hold_rejection(bool valid_input, bool customer_active, const int* available) {
    if (!valid_input) return "INVALID_INPUT";
    if (!available) return "UNKNOWN_SECTION";
    if (customer_active) return "CUSTOMER_ACTIVE";
    if (*available == 0) return "SECTION_FULL";
    return nullptr;
}
