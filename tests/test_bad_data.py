"""What happens when the download or the settings are wrong."""
import csv
import http.client
import io
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
import build  # noqa: E402
import config  # noqa: E402
import fetch_orbits  # noqa: E402
from predict_passes import stays_up  # noqa: E402

NOW = datetime(2026, 12, 29, tzinfo=timezone.utc)
FIELDS = {"ECCENTRICITY": ".001", "INCLINATION": "97.4", "RA_OF_ASC_NODE": "10",
          "ARG_OF_PERICENTER": "20", "MEAN_ANOMALY": "30", "MEAN_MOTION": "15.0",
          "BSTAR": ".0001", "MEAN_MOTION_DOT": "0", "MEAN_MOTION_DDOT": "0",
          "EPHEMERIS_TYPE": "0", "CLASSIFICATION_TYPE": "U", "ELEMENT_SET_NO": "999",
          "REV_AT_EPOCH": "1", "OBJECT_ID": "2020-001A"}


def row(number, age_days=1, **changes):
    when = (NOW - timedelta(days=age_days)).strftime("%Y-%m-%dT%H:%M:%S.%f")
    return {"OBJECT_NAME": f"SAT {number}", "NORAD_CAT_ID": str(number), "EPOCH": when,
            **FIELDS, **changes}


@pytest.fixture
def fetch(monkeypatch, tmp_path):
    """fetch(fresh, saved) runs get_orbits with a pretend website and saved copy."""
    monkeypatch.setattr(fetch_orbits, "SATELLITES", {1: ("One",), 2: ("Two",)})
    monkeypatch.setattr(fetch_orbits, "CELESTRAK_NAMES", ["SAT"])
    monkeypatch.setattr(fetch_orbits, "CACHE", tmp_path / "orbits.csv")

    def as_csv(rows):
        text = io.StringIO()
        writer = csv.DictWriter(text, fieldnames=row(1).keys())
        writer.writeheader()
        writer.writerows(rows)
        return text.getvalue()

    def run(fresh, saved=()):
        class Reply(io.BytesIO):
            def read(self, *args):
                if isinstance(fresh, Exception):
                    raise fresh
                return super().read(*args)
        body = b"" if isinstance(fresh, Exception) else as_csv(fresh).encode()
        monkeypatch.setattr(fetch_orbits.urllib.request, "urlopen", lambda *a, **k: Reply(body))
        fetch_orbits.CACHE.write_text(as_csv(saved))
        rows, notes = fetch_orbits.get_orbits(NOW)
        return {int(r["NORAD_CAT_ID"]): r for r in rows}, " ".join(notes)
    return run


def test_one_missing_satellite_does_not_make_the_others_old(fetch):
    rows, notes = fetch([row(2, age_days=0)], saved=[row(1, 3), row(2, 3)])
    assert rows[2]["EPOCH"] == row(2, 0)["EPOCH"]
    assert rows[1]["EPOCH"] == row(1, 3)["EPOCH"]
    assert "saved" in notes and "One" in notes and "Two" not in notes


def test_old_orbits_are_left_out_and_reported(fetch):
    rows, notes = fetch([row(2)], saved=[row(1, age_days=6)])
    assert list(rows) == [2] and "Left out" in notes and "One" in notes


def test_nothing_recent_stops_the_build(fetch):
    with pytest.raises(RuntimeError):
        fetch(OSError("site down"), saved=[row(1, 30), row(2, 30)])


@pytest.mark.parametrize("error", [OSError("down"), http.client.IncompleteRead(b"x")])
def test_failed_download_uses_recent_saved_copy(fetch, error):
    rows, notes = fetch(error, saved=[row(1), row(2)])
    assert set(rows) == {1, 2} and "saved" in notes


def test_duplicate_keeps_the_newest(fetch):
    rows, _ = fetch([row(1, 2), row(1, 0), row(1, 1), row(2)])
    assert rows[1]["EPOCH"] == row(1, 0)["EPOCH"]


@pytest.mark.parametrize("bad", [{"MEAN_MOTION": ""}, {"INCLINATION": "abc"},
                                 {"ECCENTRICITY": "1.5"}, {"MEAN_MOTION": "17.5"},
                                 {"EPOCH": "yesterday"}])
def test_bad_values_lose_only_that_satellite(fetch, bad):
    rows, notes = fetch([row(1, **bad), row(2)])
    assert list(rows) == [2] and "One" in notes


def test_reentering_satellite_is_spotted():
    assert stays_up(row(1), NOW)
    assert not stays_up(row(1, BSTAR="0.5"), NOW)


@pytest.mark.parametrize("days, elevation, station", [
    (0, 10, ("Tokyo", 35, 139, 0)), (7, 90, ("Tokyo", 35, 139, 0)),
    (7, 10, ("Swapped", 139, 35, 0)), (7, 10, ("Far", 35, 200, 0))])
def test_impossible_settings_are_refused(days, elevation, station):
    with pytest.raises(ValueError):
        config.check_settings(days, elevation, {1: station})


def test_no_stations_is_refused_and_ours_are_fine():
    with pytest.raises(ValueError):
        config.check_settings(7, 10, {})
    config.check_settings(config.FORECAST_DAYS, config.MIN_ELEVATION_DEG, config.STATIONS)


def test_empty_report_still_gets_its_headings(monkeypatch, tmp_path):
    monkeypatch.setattr(build, "DATA", tmp_path)
    build.save_csv("clashes", ["station", "overlap_min"], [])
    assert (tmp_path / "clashes.csv").read_text().strip() == "station,overlap_min"
