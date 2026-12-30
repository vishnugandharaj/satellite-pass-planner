"""Run the whole pipeline:  python build.py"""
import csv
import json
import math
import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from config import FORECAST_DAYS, MIN_ELEVATION_DEG, SATELLITES, STATIONS, TURNAROUND_SECONDS, check_settings
from fetch_orbits import get_orbits
from predict_passes import predict, stays_up
from schedule import assign_antennas
from story import make_story

ROOT = Path(__file__).parent
DATA, SQL, PAGE = ROOT / "data", ROOT / "sql", ROOT / "web" / "public"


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
    return columns, [dict(zip(columns, row)) for row in cursor]


def save_csv(name, columns, rows):
    with (DATA / f"{name}.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows)


def main():
    check_settings(FORECAST_DAYS, MIN_ELEVATION_DEG, STATIONS)
    now = datetime.now(timezone.utc)
    start = now.replace(minute=0, second=0, microsecond=0)
    orbits, notes = get_orbits(now)
    falling = [r for r in orbits if not stays_up(r, start)]
    if falling:
        names = ", ".join(SATELLITES[int(r["NORAD_CAT_ID"])][0] for r in falling)
        notes.append(f"Left out, orbit can't be predicted for the whole forecast: {names}.")
        orbits = [r for r in orbits if r not in falling]
    passes = predict(orbits, start)
    if not passes:
        raise RuntimeError("No passes found. Check the stations and MIN_ELEVATION_DEG in config.py.")
    assign_antennas(passes)

    with sqlite3.connect(":memory:") as db:
        load_database(db, orbits, passes)
        tables = {t: query(db, f"SELECT * FROM {t}") for t in ("satellites", "stations", "passes")}
        reports = {q: query(db, (SQL / f"{q}.sql").read_text())
                   for q in ("station_summary", "fleet_station", "clashes")}
    results = {**tables, **reports}
    for name, (columns, rows) in results.items():
        save_csv(name, columns, rows)  # these CSVs load straight into Power BI
    results = {name: rows for name, (_, rows) in results.items()}

    page = {
        "start_ts": int(start.timestamp()), "days": FORECAST_DAYS,
        "min_elevation": MIN_ELEVATION_DEG, "turnaround_s": TURNAROUND_SECONDS, "notes": notes,
        **{name: results[name] for name in ("satellites", "stations", "passes")},
        "orbits": orbits,  # the page works out live positions from these
        "story": make_story(orbits, passes, int(start.timestamp()), FORECAST_DAYS),
    }
    (PAGE / "data.js").write_text("window.DATA=" + json.dumps(page, separators=(",", ":")) + ";")
    print(f"{len(orbits)} satellites, {len(passes)} passes, {len(results['clashes'])} clashes")
    for note in notes:
        print("NOTE:", note)
    for row in results["station_summary"]:
        print(row)


if __name__ == "__main__":
    main()
