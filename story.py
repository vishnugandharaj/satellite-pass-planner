"""Step 4: pick one real clash for the page's opening story.

The forecast changes every day, so the page can't assume two particular
satellites will meet. This ranks the week's clashes and takes the best one.
"""
from datetime import datetime, timedelta, timezone

from skyfield.api import EarthSatellite, wgs84

from config import SATELLITES, STATIONS
from predict_passes import ground_track, ts

STORY_STATION = 3        # Tokyo, used whenever it has a suitable clash
DAY = 86400
STEP = 10                # seconds between points on the height curves


def overlap(a, b):
    return min(a["end_ts"], b["end_ts"]) - max(a["start_ts"], b["start_ts"])


def pick_clash(passes, start_ts, days):
    """Return (taken, missed), or None if no pass is missed because of another."""
    def suitability(pair):
        taken, missed = pair
        # Leave a day in hand, so the clash is still ahead when someone reads the page.
        upcoming = start_ts + DAY <= min(taken["start_ts"], missed["start_ts"])
        fleets = {SATELLITES[p["satellite_id"]][1] for p in pair}
        return (upcoming or days < 2,
                overlap(taken, missed) >= 120,        # long enough to see on a chart
                taken["station_id"] == STORY_STATION,
                missed["antenna"] == 2,               # a second antenna would fix it
                len(fleets) == 2,
                min(taken["max_elevation"], missed["max_elevation"]))

    pairs = [(a, b) for a in passes if a["antenna"] == 1
             for b in passes if b["antenna"] != 1
             and a["station_id"] == b["station_id"]
             and a["satellite_id"] != b["satellite_id"] and overlap(a, b) > 0]
    return max(pairs, key=suitability, default=None)


def tell(p, orbit, passes, t0, t1):
    """Everything the page draws about one of the two satellites."""
    satellite = EarthSatellite.from_omm(ts, orbit)
    _, lat, lon, height = STATIONS[p["station_id"]]
    moments = [datetime.fromtimestamp(t, timezone.utc) for t in range(t0, t1 + 1, STEP)]
    altitude, azimuth, _ = (satellite - wgs84.latlon(lat, lon, elevation_m=height)).at(
        ts.from_datetimes(moments)).altaz()
    return {
        **{k: p[k] for k in ("satellite_id", "start_ts", "end_ts", "max_elevation", "antenna")},
        "elevation": [round(float(x), 1) for x in altitude.degrees],
        "azimuth": [round(float(x), 1) for x in azimuth.degrees],
        "passes_this_week": sum(q["satellite_id"] == p["satellite_id"]
                                and q["station_id"] == p["station_id"] for q in passes),
    }


def make_story(orbits, passes, start_ts, days):
    pair = pick_clash(passes, start_ts, days)
    if pair is None:
        return None                       # the page leaves the story out
    taken, missed = pair
    orbit = {int(r["NORAD_CAT_ID"]): r for r in orbits}
    t0 = min(taken["start_ts"], missed["start_ts"]) - 120
    t1 = max(taken["end_ts"], missed["end_ts"]) + 120
    row = orbit[missed["satellite_id"]]
    lap_minutes = round(1440 / float(row["MEAN_MOTION"]))
    middle = (missed["start_ts"] + missed["end_ts"]) / 2
    lap_start = datetime.fromtimestamp(middle, timezone.utc) - timedelta(minutes=lap_minutes)
    return {
        "station_id": taken["station_id"], "t0": t0, "step": STEP,
        "taken": tell(taken, orbit[taken["satellite_id"]], passes, t0, t1),
        "missed": tell(missed, row, passes, t0, t1),
        "lap": ground_track(row, lap_start, lap_minutes),   # one lap, ending over the station
    }
