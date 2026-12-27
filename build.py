"""Run the whole pipeline:  python build.py"""
import csv
import json
import math
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from config import FORECAST_DAYS, MIN_ELEVATION_DEG, SATELLITES, STATIONS
from fetch_orbits import get_orbits
from predict_passes import ground_track, predict
from schedule import assign_antennas

ROOT = Path(__file__).parent
DATA, SQL, SITE = ROOT / "data", ROOT / "sql", ROOT / "site"


def altitude_km(orbits_per_day):
    """Kepler's third law: the faster a satellite circles, the lower it is."""
    seconds = 86400 / orbits_per_day
    return round((398600.4418 * (seconds / (2 * math.pi)) ** 2) ** (1 / 3) - 6378.137)


def load_database(db, orbits, passes):
    db.executescript((SQL / "schema.sql").read_text())
    db.executemany("INSERT INTO satellites VALUES (?,?,?,?,?,?,?)", [
        (int(r["NORAD_CAT_ID"]), *SATELLITES[int(r["NORAD_CAT_ID"])],
         float(r["INCLINATION"]), altitude_km(float(r["MEAN_MOTION"])), r["EPOCH"]) for r in orbits])
    db.executemany("INSERT INTO stations VALUES (?,?,?,?)",
                   [(i, name, lat, lon) for i, (name, lat, lon, _) in STATIONS.items()])
    db.executemany("""INSERT INTO passes VALUES (:pass_id, :satellite_id, :station_id,
                      :start_ts, :end_ts, :max_elevation, :antenna)""", passes)


def query(db, sql):
    cursor = db.execute(sql)
    columns = [c[0] for c in cursor.description]
    return [dict(zip(columns, row)) for row in cursor]


def save_csv(name, rows):
    with (DATA / f"{name}.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)


def main():
    start = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    orbits = get_orbits()
    passes = predict(orbits, start)
    assign_antennas(passes)

    with sqlite3.connect(":memory:") as db:
        load_database(db, orbits, passes)
        tables = {t: query(db, f"SELECT * FROM {t}") for t in ("satellites", "stations", "passes")}
        reports = {q: query(db, (SQL / f"{q}.sql").read_text())
                   for q in ("station_summary", "fleet_station", "clashes")}
    for name, rows in {**tables, **reports}.items():
        save_csv(name, rows)  # these CSVs load straight into Power BI

    page = {
        "start_ts": int(start.timestamp()), "days": FORECAST_DAYS,
        "min_elevation": MIN_ELEVATION_DEG, **tables, **reports,
        "tracks": {r["NORAD_CAT_ID"]: ground_track(r, start) for r in orbits},
    }
    (SITE / "data.js").write_text("window.DATA=" + json.dumps(page, separators=(",", ":")) + ";")
    print(f"{len(orbits)} satellites, {len(passes)} passes, {len(reports['clashes'])} clashes")
    for row in reports["station_summary"]:
        print(row)


if __name__ == "__main__":
    main()
