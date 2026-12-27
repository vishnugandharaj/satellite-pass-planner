"""Step 1: download the latest public orbit data from CelesTrak."""
import csv
import io
import urllib.parse
import urllib.request
from pathlib import Path

from config import CELESTRAK_NAMES, SATELLITES

CACHE = Path(__file__).parent / "data" / "orbits.csv"
URL = "https://celestrak.org/NORAD/elements/gp.php?NAME={}&FORMAT=csv"


def download():
    """Return one row (a dict) per satellite in our list."""
    rows = []
    for name in CELESTRAK_NAMES:
        with urllib.request.urlopen(URL.format(urllib.parse.quote(name)), timeout=30) as reply:
            text = reply.read().decode()
        rows += [r for r in csv.DictReader(io.StringIO(text))
                 if int(r["NORAD_CAT_ID"]) in SATELLITES]
    missing = set(SATELLITES) - {int(r["NORAD_CAT_ID"]) for r in rows}
    if missing:
        raise ValueError(f"CelesTrak returned no data for: {sorted(missing)}")
    return rows


def get_orbits():
    """Use fresh data if we can. If the site is down, fall back to the saved copy."""
    try:
        rows = download()
    except (OSError, ValueError, KeyError) as error:
        if not CACHE.exists():
            raise
        print(f"WARNING: download failed ({error}). Using the saved copy.")
        with CACHE.open(newline="") as f:
            return list(csv.DictReader(f))
    CACHE.parent.mkdir(exist_ok=True)
    with CACHE.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=rows[0].keys())
        writer.writeheader()
        writer.writerows(rows)
    return rows
