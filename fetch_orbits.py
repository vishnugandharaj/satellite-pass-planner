"""Step 1: download the latest public orbit data from CelesTrak."""
import csv
import http.client
import io
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

from config import CELESTRAK_NAMES, MAX_ORBIT_AGE_DAYS, SATELLITES

CACHE = Path(__file__).parent / "data" / "orbits.csv"
URL = "https://celestrak.org/NORAD/elements/gp.php?NAME={}&FORMAT=csv"


def epoch(row):
    """When this orbit was measured."""
    return datetime.fromisoformat(row["EPOCH"]).replace(tzinfo=timezone.utc)


def is_usable(row):
    """True if the row is one of our satellites and its numbers make sense."""
    try:
        epoch(row)
        for column in ("INCLINATION", "RA_OF_ASC_NODE", "ARG_OF_PERICENTER",
                       "MEAN_ANOMALY", "BSTAR", "MEAN_MOTION_DOT", "MEAN_MOTION_DDOT"):
            float(row[column])
        return (int(row["NORAD_CAT_ID"]) in SATELLITES
                and 0 <= float(row["ECCENTRICITY"]) < 1
                and 0 < float(row["MEAN_MOTION"]) < 17)  # faster than this = falling back to Earth
    except (KeyError, TypeError, ValueError):
        return False


def newest_by_satellite(rows):
    """{catalogue number: row}, ignoring bad rows and keeping the newest duplicate."""
    newest = {}
    for row in filter(is_usable, rows):
        number = int(row["NORAD_CAT_ID"])
        if number not in newest or epoch(row) > epoch(newest[number]):
            newest[number] = row
    return newest


def download():
    """Every row CelesTrak gives us. A failed request loses one name, not all of them."""
    rows = []
    for name in CELESTRAK_NAMES:
        try:
            with urllib.request.urlopen(URL.format(urllib.parse.quote(name)), timeout=30) as reply:
                rows += csv.DictReader(io.StringIO(reply.read().decode()))
        except (OSError, http.client.HTTPException, ValueError, csv.Error) as error:
            print(f"WARNING: could not download {name}: {error}")
    return rows


def get_orbits(now):
    """Return (rows, notes). Notes are plain sentences for the dashboard to show.

    Each satellite uses its fresh row, or its saved row if there is no fresh one.
    Either way, an orbit that is too old is left out rather than shown as current.
    """
    saved = {}
    if CACHE.exists():
        with CACHE.open(newline="") as f:
            saved = newest_by_satellite(csv.DictReader(f))
    fresh = newest_by_satellite(download())

    rows, from_saved, left_out = [], [], []
    for number, (name, *_) in SATELLITES.items():
        row = fresh.get(number) or saved.get(number)
        if row is None or now - epoch(row) > timedelta(days=MAX_ORBIT_AGE_DAYS):
            left_out.append(name)
            continue
        rows.append(row)
        if number not in fresh:
            from_saved.append(name)
    if not rows:
        raise RuntimeError(f"No satellite has orbit data from the last {MAX_ORBIT_AGE_DAYS} days.")

    notes = []
    if left_out:
        notes.append(f"Left out, no usable orbit data from the last {MAX_ORBIT_AGE_DAYS} days: "
                     f"{', '.join(left_out)}.")
    if from_saved:
        notes.append(f"Using saved orbit data, nothing usable in today's download: {', '.join(from_saved)}.")

    CACHE.parent.mkdir(exist_ok=True)
    with CACHE.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys(), extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)
    return rows, notes
