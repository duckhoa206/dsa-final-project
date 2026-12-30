cmake_minimum_required(VERSION 3.18)
project(dsa_ticketing LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

include(FetchContent)
find_package(nlohmann_json 3.12 CONFIG QUIET)
if(NOT nlohmann_json_FOUND)
    FetchContent_Declare(nlohmann_json
        GIT_REPOSITORY https://github.com/nlohmann/json.git
        GIT_TAG v3.12.0
        GIT_SHALLOW TRUE
    )
    FetchContent_MakeAvailable(nlohmann_json)
endif()

add_library(ticket_core
    src/backend/ticket_service.cpp
    src/backend/ticket_service_snapshot.cpp
    Huy/src/backend/tra_ma/hold_index.cpp
    Huy/src/backend/luu_nap/snapshot.cpp
    Khoa/src/backend/theo_doi_han/expiry_index.cpp
    "Thiện/src/backend/nha_ve/hold_rules.cpp"
    "Quân/src/backend/hang_cho/wait_queue.cpp"
)
target_include_directories(ticket_core PUBLIC
    src/backend
    Huy/src/backend/tra_ma
    Huy/src/backend/luu_nap
    Khoa/src/backend/theo_doi_han
    "Thiện/src/backend/nha_ve"
    "Quân/src/backend/hang_cho"
)
target_link_libraries(ticket_core PRIVATE nlohmann_json::nlohmann_json)

add_executable(ticket_cli "Quân/src/backend/giao_dien_lenh/ticket_cli.cpp")
target_link_libraries(ticket_cli PRIVATE ticket_core)

option(TICKETING_BUILD_HTTP "Build the local Crow API" ON)
if(TICKETING_BUILD_HTTP)
    find_package(Crow 1.3 CONFIG QUIET)
    if(NOT Crow_FOUND)
        set(CROW_BUILD_EXAMPLES OFF)
        set(CROW_BUILD_TESTS OFF)
        set(CROW_INSTALL OFF)
        set(CROW_ENABLE_SSL OFF)
        set(CROW_ENABLE_COMPRESSION OFF)
        FetchContent_Declare(crow
            GIT_REPOSITORY https://github.com/CrowCpp/Crow.git
            GIT_TAG v1.3.0
            GIT_SHALLOW TRUE
        )
        FetchContent_MakeAvailable(crow)
    endif()
    add_executable(ticket_http src/backend/ticket_http.cpp)
    target_link_libraries(ticket_http PRIVATE ticket_core Crow::Crow)
endif()

include(CTest)
# Bản công khai không kèm một số bộ test và chương trình đo, thiếu tệp nào thì bỏ qua mục đó.
if(BUILD_TESTING)
    if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/Khoa/tests/test_binary_heap.cpp")
        add_executable(test_binary_heap Khoa/tests/test_binary_heap.cpp)
        target_link_libraries(test_binary_heap PRIVATE ticket_core)
        add_test(NAME binary_heap COMMAND test_binary_heap)
    endif()

    if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/tests/test_direct_hold.cpp")
        add_executable(test_direct_hold tests/test_direct_hold.cpp)
        target_link_libraries(test_direct_hold PRIVATE ticket_core)
        add_test(NAME direct_hold COMMAND test_direct_hold)
    endif()

    add_executable(test_hash_table Huy/tests/test_hash_table.cpp)
    target_link_libraries(test_hash_table PRIVATE ticket_core)
    add_test(NAME hash_table COMMAND test_hash_table)

    if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/tests/test_snapshot_roundtrip.cpp")
        add_executable(test_snapshot tests/test_snapshot_roundtrip.cpp)
        target_link_libraries(test_snapshot PRIVATE ticket_core)
        configure_file(Huy/tests/snapshot_v1.json snapshot-tests/snapshot_v1.json COPYONLY)
        add_test(NAME snapshot_roundtrip COMMAND test_snapshot)
        set_tests_properties(snapshot_roundtrip PROPERTIES
            WORKING_DIRECTORY "${CMAKE_CURRENT_BINARY_DIR}/snapshot-tests")
    endif()

    add_executable(test_wait_queue "Quân/tests/test_wait_queue.cpp")
    target_link_libraries(test_wait_queue PRIVATE ticket_core)
    add_test(NAME wait_queue COMMAND test_wait_queue)

    if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/tests/test_waitlist_release.cpp")
        add_executable(test_waitlist_release tests/test_waitlist_release.cpp)
        target_link_libraries(test_waitlist_release PRIVATE ticket_core)
        configure_file(tests/waitlist_fixture.json snapshot-tests/waitlist_fixture.json COPYONLY)
        add_test(NAME waitlist_release COMMAND test_waitlist_release)
        set_tests_properties(waitlist_release PROPERTIES
            WORKING_DIRECTORY "${CMAKE_CURRENT_BINARY_DIR}/snapshot-tests")
    endif()

    if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/tests/test_reference_model.cpp")
        add_executable(test_reference_model tests/test_reference_model.cpp)
        target_link_libraries(test_reference_model PRIVATE ticket_core)
        add_test(NAME reference_model COMMAND test_reference_model)
        set_tests_properties(reference_model PROPERTIES
            WORKING_DIRECTORY "${CMAKE_CURRENT_BINARY_DIR}/snapshot-tests")
    endif()
endif()

add_executable(benchmark_lookup EXCLUDE_FROM_ALL Huy/do-hieu-nang/benchmark_lookup.cpp)
target_link_libraries(benchmark_lookup PRIVATE ticket_core)

if(EXISTS "${CMAKE_CURRENT_SOURCE_DIR}/Khoa/do-hieu-nang/benchmark_expiry.cpp")
    add_executable(benchmark_expiry EXCLUDE_FROM_ALL Khoa/do-hieu-nang/benchmark_expiry.cpp)
    target_link_libraries(benchmark_expiry PRIVATE ticket_core)
endif()

add_executable(benchmark_cancel EXCLUDE_FROM_ALL "Thiện/so-sanh-khi-huy/bench_cancel.cpp")
target_link_libraries(benchmark_cancel PRIVATE ticket_core)
