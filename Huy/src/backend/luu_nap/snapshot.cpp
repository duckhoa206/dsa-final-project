/*
Tác giả: Phạm Đức Khoa
Id: 24149170
Lần truy cập cuối: 28/12/2026
Nội dung: Đọc và ghi snapshot giữ vé
*/

#include "snapshot.hpp"

#include <nlohmann/json.hpp>

#include <array>
#include <fstream>
#include <limits>
#include <random>
#include <unordered_set>
#include <utility>

namespace {
using Json = nlohmann::json;
struct InvalidSnapshot {};

constexpr std::pair<const char*, HoldStatus> statuses[] = {
    {"WAITING", HoldStatus::WAITING}, {"HELD", HoldStatus::HELD},
    {"CONFIRMED", HoldStatus::CONFIRMED}, {"CANCELLED", HoldStatus::CANCELLED},
    {"EXPIRED", HoldStatus::EXPIRED},
};

template<class Integer>
Integer read_integer(const Json& value) {
    if (value.is_number_unsigned()) {
        const auto number = value.get<std::uint64_t>();
        if (number <= static_cast<std::uint64_t>(std::numeric_limits<Integer>::max())) {
            return static_cast<Integer>(number);
        }
    } else if (value.is_number_integer()) {
        const auto number = value.get<std::int64_t>();
        if (number >= std::numeric_limits<Integer>::min() &&
            number <= std::numeric_limits<Integer>::max()) {
            return static_cast<Integer>(number);
        }
    }
    throw InvalidSnapshot{};
}

Hold read_hold(const Json& row) {
    const auto name = row.at("status").get<std::string>();
    for (const auto& [label, status] : statuses) {
        if (label != name) continue;
        const auto& expires = row.at("expires_at");
        std::optional<Minute> expires_at;
        if (!expires.is_null()) expires_at = read_integer<Minute>(expires);
        Hold hold{read_integer<HoldId>(row.at("hold_id")), row.at("section_id").get<std::string>(),
                  row.at("customer_id").get<std::string>(), read_integer<Minute>(row.at("created_at")),
                  expires_at, status};
        // Tệp cũ không có trường này.
        if (row.contains("access_token")) hold.access_token = row.at("access_token").get<std::string>();
        return hold;
    }
    throw InvalidSnapshot{};
}

Json write_hold(const Hold& hold) {
    for (const auto& [label, status] : statuses) {
        if (status != hold.status) continue;
        Json row = {{"hold_id", hold.hold_id}, {"section_id", hold.section_id},
                    {"customer_id", hold.customer_id}, {"created_at", hold.created_at},
                    {"expires_at", hold.expires_at ? Json(*hold.expires_at) : Json(nullptr)},
                    {"status", label}};
        if (!hold.access_token.empty()) row["access_token"] = hold.access_token;
        return row;
    }
    throw InvalidSnapshot{};
}

Snapshot decode(const std::string& bytes) {
    if (bytes.find('\0') != std::string::npos) throw InvalidSnapshot{};
    std::vector<std::unordered_set<std::string>> object_keys;
    const auto root = Json::parse(bytes, [&](int, Json::parse_event_t event, Json& item) {
        if (event == Json::parse_event_t::object_start) object_keys.emplace_back();
        if (event == Json::parse_event_t::object_end) object_keys.pop_back();
        if (event == Json::parse_event_t::key &&
            !object_keys.back().insert(item.get<std::string>()).second) {
            throw InvalidSnapshot{};
        }
        return true;
    });
    Snapshot result;
    result.version = read_integer<int>(root.at("version"));
    if (root.contains("ticks_per_minute")) {
        result.ticks_per_minute = read_integer<Minute>(root.at("ticks_per_minute"));
    }
    result.current_minute = read_integer<Minute>(root.at("current_minute"));
    result.hold_duration = read_integer<Minute>(root.at("hold_duration"));
    result.next_hold_id = read_integer<HoldId>(root.at("next_hold_id"));
    for (const auto& [section, capacity] : root.at("sections").get_ref<const Json::object_t&>()) {
        result.sections.emplace(section, read_integer<int>(capacity));
    }
    for (const auto& row : root.at("holds").get_ref<const Json::array_t&>()) {
        result.holds.push_back(read_hold(row));
    }
    for (const auto& [section, queue] : root.at("waitlists").get_ref<const Json::object_t&>()) {
        auto& ids = result.waitlists[section];
        for (const auto& id : queue.get_ref<const Json::array_t&>()) {
            ids.push_back(read_integer<HoldId>(id));
        }
    }
    return result;
}

std::filesystem::path make_staging_directory(const std::filesystem::path& destination) {
    std::random_device random;
    const auto parent = destination.has_parent_path() ? destination.parent_path() : ".";
    for (int attempt = 0; attempt < 16; ++attempt) {
        auto directory = parent / (".ticket-snapshot-" + std::to_string(random()));
        std::error_code error;
        if (std::filesystem::create_directory(directory, error)) return directory;
        if (error && error != std::errc::file_exists) break;
    }
    return {};
}

struct StagedFile {
    std::filesystem::path directory;
    std::filesystem::path path;

    ~StagedFile() {
        std::error_code error;
        std::filesystem::remove(path, error);
        std::filesystem::remove(directory, error);
    }
};
}

Outcome<Snapshot> read_snapshot(const std::filesystem::path& path) {
    std::error_code error;
    if (!std::filesystem::is_regular_file(path, error)) {
        return {false, "IO_ERROR", std::nullopt};
    }
    std::ifstream input(path, std::ios::binary);
    if (!input) return {false, "IO_ERROR", std::nullopt};

    std::string bytes;
    std::array<char, 4096> buffer;
    while (input.read(buffer.data(), buffer.size())) {
        bytes.append(buffer.data(), buffer.size());
    }
    if (input.bad() || !input.eof()) return {false, "IO_ERROR", std::nullopt};
    bytes.append(buffer.data(), static_cast<std::size_t>(input.gcount()));

    try {
        return {true, "OK", decode(bytes)};
    } catch (const Json::exception&) {
        return {false, "INVALID_SNAPSHOT", std::nullopt};
    } catch (const InvalidSnapshot&) {
        return {false, "INVALID_SNAPSHOT", std::nullopt};
    }
}

Outcome<bool> write_snapshot(const std::filesystem::path& path, const Snapshot& snapshot) {
    std::string bytes;
    try {
        auto holds = Json::array();
        for (const auto& hold : snapshot.holds) holds.push_back(write_hold(hold));
        Json root = {{"version", snapshot.version}, {"sections", snapshot.sections},
                           {"current_minute", snapshot.current_minute},
                           {"hold_duration", snapshot.hold_duration},
                           {"next_hold_id", snapshot.next_hold_id}, {"holds", std::move(holds)},
                           {"waitlists", snapshot.waitlists}};
        if (snapshot.ticks_per_minute != 1) root["ticks_per_minute"] = snapshot.ticks_per_minute;
        bytes = root.dump(2);
    } catch (const Json::exception&) {
        return {false, "INVALID_SNAPSHOT", std::nullopt};
    } catch (const InvalidSnapshot&) {
        return {false, "INVALID_SNAPSHOT", std::nullopt};
    }

    if (path.empty()) return {false, "IO_ERROR", std::nullopt};
    const auto directory = make_staging_directory(path);
    if (directory.empty()) return {false, "IO_ERROR", std::nullopt};
    const StagedFile staged{directory, directory / "state.json"};
    std::ofstream output(staged.path, std::ios::binary);
    output << bytes << '\n';
    output.close();
    if (!output) return {false, "IO_ERROR", std::nullopt};

    // The staging directory is beside the destination so the rename stays on one volume.
    std::error_code error;
    std::filesystem::rename(staged.path, path, error);
    if (error) return {false, "IO_ERROR", std::nullopt};
    return {true, "OK", std::nullopt};
}
