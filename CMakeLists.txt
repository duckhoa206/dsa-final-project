cmake_minimum_required(VERSION 3.18)
project(dsa_ticketing LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

add_library(ticket_core
    src/backend/ticket_service.cpp
    Huy/src/backend/tra_ma/hold_index.cpp
    Khoa/src/backend/theo_doi_han/expiry_index.cpp
    "Thiện/src/backend/nha_ve/hold_rules.cpp"
)
target_include_directories(ticket_core PUBLIC
    src/backend
    Huy/src/backend/tra_ma
    Khoa/src/backend/theo_doi_han
    "Thiện/src/backend/nha_ve"
)

add_executable(ticket_cli "Quân/src/backend/giao_dien_lenh/ticket_cli.cpp")
target_link_libraries(ticket_cli PRIVATE ticket_core)

option(TICKETING_BUILD_HTTP "Build the local Crow API" ON)
if(TICKETING_BUILD_HTTP)
    find_package(Crow 1.3 CONFIG QUIET)
    if(NOT Crow_FOUND)
        include(FetchContent)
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
if(BUILD_TESTING)
    add_executable(test_direct_hold tests/test_direct_hold.cpp)
    target_link_libraries(test_direct_hold PRIVATE ticket_core)
    add_test(NAME direct_hold COMMAND test_direct_hold)
endif()
