"""Step 2: work out when each station can see each satellite."""
from datetime import timedelta

from skyfield.api import EarthSatellite, load, wgs84

from config import FORECAST_DAYS, MIN_ELEVATION_DEG, STATIONS

ts = load.timescale(builtin=True)  # builtin=True means no extra downloads

RISE, PEAK, SET = 0, 1, 2  # the event codes Skyfield returns


def predict(orbit_rows, start):
    """Return a list of passes. `start` is a timezone-aware UTC datetime."""
    t0 = ts.from_datetime(start)
    t1 = ts.from_datetime(start + timedelta(days=FORECAST_DAYS))
    passes = []
    for row in orbit_rows:
        satellite = EarthSatellite.from_omm(ts, row)
        for station_id, (_, lat, lon, height) in STATIONS.items():
            station = wgs84.latlon(lat, lon, elevation_m=height)
            times, events = satellite.find_events(
                station, t0, t1, altitude_degrees=MIN_ELEVATION_DEG)
            rise, peak = None, 0
            for t, event in zip(times, events):
                if event == RISE:
                    rise, peak = t, 0
                elif event == PEAK:
                    elevation = (satellite - station).at(t).altaz()[0].degrees
                    peak = max(peak, elevation)
                elif event == SET and rise is not None:
                    # Passes already under way at the start, or unfinished at the
                    # end, never get here, so we only keep complete passes.
                    passes.append({
                        "satellite_id": int(row["NORAD_CAT_ID"]),
                        "station_id": station_id,
                        "start_ts": round(rise.utc_datetime().timestamp()),
                        "end_ts": round(t.utc_datetime().timestamp()),
                        "max_elevation": round(float(peak), 1),
                    })
                    rise = None
    passes.sort(key=lambda p: (p["start_ts"], p["station_id"], p["satellite_id"]))
    for number, p in enumerate(passes, start=1):
        p["pass_id"] = number
    return passes


def ground_track(row, start, minutes=100):
    """[longitude, latitude] under the satellite, one point per minute."""
    satellite = EarthSatellite.from_omm(ts, row)
    t = ts.from_datetimes([start + timedelta(minutes=m) for m in range(minutes + 1)])
    point = wgs84.subpoint_of(satellite.at(t))
    return [[round(float(lon), 2), round(float(lat), 2)]
            for lon, lat in zip(point.longitude.degrees, point.latitude.degrees)]
