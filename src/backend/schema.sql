-- Tác giả: Phạm Đức Khoa
-- Id: 24149170
-- Lần truy cập cuối: 20/12/2026
-- Nội dung: Danh mục World Cup 2026 cho đồ án DSA

CREATE TABLE IF NOT EXISTS stadiums (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    country TEXT NOT NULL,
    map_width INTEGER,
    map_height INTEGER,
    CHECK ((map_width IS NULL) = (map_height IS NULL))
);

CREATE TABLE IF NOT EXISTS stadium_pitch_photos (
    stadium_id TEXT PRIMARY KEY REFERENCES stadiums(id),
    image BLOB NOT NULL CHECK (length(image) > 0),
    source TEXT NOT NULL,
    author TEXT NOT NULL,
    license_url TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sections (
    stadium_id TEXT NOT NULL REFERENCES stadiums(id),
    number TEXT NOT NULL,
    position INTEGER NOT NULL,
    outline TEXT NOT NULL,
    x REAL NOT NULL,
    y REAL NOT NULL,
    rotation REAL NOT NULL,
    vertical_label INTEGER NOT NULL CHECK (vertical_label IN (0, 1)),
    PRIMARY KEY (stadium_id, number)
);

CREATE TABLE IF NOT EXISTS seats (
    id TEXT PRIMARY KEY,
    stadium_id TEXT NOT NULL,
    section_number TEXT NOT NULL,
    row_name TEXT NOT NULL,
    seat_number INTEGER NOT NULL CHECK (seat_number > 0),
    FOREIGN KEY (stadium_id, section_number) REFERENCES sections(stadium_id, number),
    UNIQUE (stadium_id, section_number, row_name, seat_number)
);

CREATE TABLE IF NOT EXISTS teams (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS matches (
    number INTEGER PRIMARY KEY,
    stage TEXT NOT NULL,
    group_name TEXT,
    date TEXT NOT NULL,
    stadium_id TEXT NOT NULL REFERENCES stadiums(id),
    home_id TEXT NOT NULL REFERENCES teams(id),
    away_id TEXT NOT NULL REFERENCES teams(id),
    home_goals INTEGER NOT NULL CHECK (home_goals >= 0),
    away_goals INTEGER NOT NULL CHECK (away_goals >= 0),
    extra_time INTEGER NOT NULL CHECK (extra_time IN (0, 1)),
    home_penalties INTEGER CHECK (home_penalties >= 0),
    away_penalties INTEGER CHECK (away_penalties >= 0),
    CHECK (home_id <> away_id),
    CHECK ((home_penalties IS NULL) = (away_penalties IS NULL))
);

CREATE TABLE IF NOT EXISTS ticket_offers (
    section_id TEXT PRIMARY KEY,
    match_number INTEGER NOT NULL REFERENCES matches(number),
    seat_id TEXT NOT NULL REFERENCES seats(id),
    price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
    UNIQUE (match_number, seat_id)
);

CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    team_id TEXT NOT NULL REFERENCES teams(id),
    name TEXT NOT NULL,
    shirt_number INTEGER NOT NULL,
    position TEXT NOT NULL CHECK (position IN ('GK', 'DF', 'MF', 'FW')),
    birth_date TEXT NOT NULL,
    club TEXT,
    height_cm INTEGER,
    caps INTEGER,
    international_goals INTEGER,
    status TEXT NOT NULL,
    source TEXT NOT NULL,
    UNIQUE (team_id, shirt_number)
);

CREATE TABLE IF NOT EXISTS player_photos (
    player_id TEXT PRIMARY KEY REFERENCES players(id),
    path TEXT NOT NULL UNIQUE,
    source TEXT NOT NULL,
    author TEXT NOT NULL,
    license TEXT NOT NULL,
    license_url TEXT
);

CREATE TABLE IF NOT EXISTS metrics (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    source TEXT NOT NULL,
    description TEXT
);

CREATE TABLE IF NOT EXISTS metric_entries (
    metric_id TEXT NOT NULL REFERENCES metrics(id),
    position INTEGER NOT NULL,
    team_id TEXT NOT NULL REFERENCES teams(id),
    player_id TEXT REFERENCES players(id),
    player_label TEXT,
    value REAL NOT NULL,
    PRIMARY KEY (metric_id, position),
    CHECK ((player_id IS NULL) = (player_label IS NULL))
);

CREATE TABLE IF NOT EXISTS standings (
    position INTEGER PRIMARY KEY,
    team_id TEXT NOT NULL UNIQUE REFERENCES teams(id),
    label TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS tournament_totals (
    label TEXT PRIMARY KEY,
    value REAL NOT NULL
);
