"""Independent check: compare our passes with PyEphem, a separate astronomy library.

    pip install ephem
    python build.py && python tests/check_against_ephem.py

PyEphem only reads the older two-line format, which can't hold catalogue numbers
above 99999, so satellites newer than that are skipped here.
"""
import csv
import math
import statistics
import sys
from datetime import datetime, timezone
from pathlib import Path

import ephem
from sgp4 import exporter, omm
from sgp4.api import Satrec

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
from config import MIN_ELEVATION_DEG, STATIONS  # noqa: E402

rows = lambda name: list(csv.DictReader((ROOT / "data" / name).open()))
bodies = {}
for r in rows("orbits.csv"):
    if int(r["NORAD_CAT_ID"]) <= 99999:
        sat = Satrec()
        omm.initialize(sat, r)
        bodies[r["NORAD_CAT_ID"]] = ephem.readtle(r["OBJECT_NAME"], *exporter.export_tle(sat))


def elevation(body, station_id, ts):
    _, lat, lon, height = STATIONS[int(station_id)]
    seen = ephem.Observer()
    seen.lat, seen.lon, seen.elevation, seen.pressure = str(lat), str(lon), height, 0
    seen.date = ephem.Date(datetime.fromtimestamp(ts, timezone.utc).replace(tzinfo=None))
    body.compute(seen)
    return math.degrees(body.alt)


def crossing(body, station_id, guess):
    """Time nearest `guess` (within 2 minutes) when PyEphem crosses the limit."""
    above = lambda t: elevation(body, station_id, t) >= MIN_ELEVATION_DEG
    low, high = guess - 120, guess + 120
    first = above(low)
    if above(high) == first:
        return None
    while high - low > 0.1:
        middle = (low + high) / 2
        low, high = (middle, high) if above(middle) == first else (low, middle)
    return low


# Low passes barely clear the limit, so their edges are ill-defined; test 15 degrees and up.
errors, missing = [], 0
sample = [p for p in rows("passes.csv")
          if p["satellite_id"] in bodies and float(p["max_elevation"]) >= 15]
for p in sample:
    for edge in ("start_ts", "end_ts"):
        t = crossing(bodies[p["satellite_id"]], p["station_id"], int(p[edge]))
        if t is None:
            missing += 1
        else:
            errors.append(abs(t - int(p[edge])))
print(f"{len(bodies)} satellites, {len(sample)} passes, {missing} edges not matched")
print(f"start/end difference: median {statistics.median(errors):.1f}s, worst {max(errors):.1f}s")
