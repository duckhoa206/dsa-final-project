#include "wait_queue.hpp"

#include <cstdlib>
#include <iostream>
#include <vector>

#define CHECK(condition) do { \
    if (!(condition)) { \
        std::cerr << "Dòng " << __LINE__ << ": " << #condition << '\n'; \
        return EXIT_FAILURE; \
    } \
} while (false)

int main() {
    WaitQueue queue;
    CHECK(!queue.pop_next("A"));
    CHECK(!queue.remove("A", 1));

    queue.add("A", 2);
    queue.add("A", 4);
    queue.add("B", 3);
    queue.add("A", 2);
    CHECK(queue.snapshot()["A"] == (std::vector<HoldId>{2, 4}));
    CHECK(queue.snapshot()["B"] == (std::vector<HoldId>{3}));

    CHECK(queue.remove("A", 2));
    CHECK(!queue.remove("A", 2));
    CHECK(queue.pop_next("A") == 4);
    CHECK(!queue.pop_next("A"));
    CHECK(queue.pop_next("B") == 3);
    CHECK(queue.snapshot()["B"].empty());

    queue.replace({{"A", {7, 8, 9}}, {"B", {}}});
    CHECK(queue.remove("A", 8));
    CHECK(queue.pop_next("A") == 7);
    CHECK(queue.pop_next("A") == 9);
    CHECK(!queue.pop_next("B"));

    WaitQueue copy = queue;
    copy.add("A", 11);
    CHECK(copy.pop_next("A") == 11);
    CHECK(!queue.pop_next("A"));

    std::cout << "OK: hàng chờ theo khu\n";
}
