-- A small star schema: one fact table (passes), two dimension tables.
CREATE TABLE satellites (
    satellite_id INTEGER PRIMARY KEY,   -- catalogue number
    name TEXT NOT NULL, fleet TEXT NOT NULL, sensor TEXT NOT NULL,
    inclination REAL NOT NULL,          -- tilt of the orbit, degrees
    altitude_km REAL NOT NULL,          -- average height above the equator
    orbit_epoch TEXT NOT NULL           -- when the orbit was measured (UTC)
);
CREATE TABLE stations (
    station_id INTEGER PRIMARY KEY,
    name TEXT NOT NULL, latitude REAL NOT NULL, longitude REAL NOT NULL
);
CREATE TABLE passes (
    pass_id INTEGER PRIMARY KEY,
    satellite_id INTEGER NOT NULL REFERENCES satellites,
    station_id INTEGER NOT NULL REFERENCES stations,
    start_ts INTEGER NOT NULL,          -- Unix seconds, so end - start is just subtraction
    end_ts INTEGER NOT NULL,
    max_elevation REAL NOT NULL,
    antenna INTEGER                     -- 1 = taken, 2 = needs a second antenna, NULL = lost
);
CREATE INDEX idx_passes_station_time ON passes (station_id, start_ts);
