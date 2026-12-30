"""Run with:  python -m pytest"""
import random
import sqlite3
import sys
from itertools import combinations
from pathlib import Path

ROOT = Path(__file__).parent.parent
sys.path.insert(0, str(ROOT))
from schedule import assign_antennas, best_schedule  # noqa: E402
from story import pick_clash  # noqa: E402


def make(start, end, number=1, satellite=1):
    return {"pass_id": number, "satellite_id": satellite, "station_id": 1,
            "start_ts": start, "end_ts": end, "max_elevation": 45.0}


def overlaps(a, b):
    return a["start_ts"] < b["end_ts"] and b["start_ts"] < a["end_ts"]


def seconds(passes):
    return sum(p["end_ts"] - p["start_ts"] for p in passes)


def test_one_long_pass_beats_two_short_ones():
    assert best_schedule([make(0, 4), make(3, 20), make(19, 22)]) == [make(3, 20)]


def test_back_to_back_passes_are_not_a_clash():
    assert len(best_schedule([make(0, 10), make(130, 140)])) == 2


def test_schedule_matches_trying_every_combination(monkeypatch):
    monkeypatch.setattr("schedule.TURNAROUND_SECONDS", 0)
    rng = random.Random(7)
    for _ in range(150):
        passes = []
        for n in range(9):
            start = rng.randrange(60)
            passes.append(make(start, start + rng.randrange(1, 20), n))
        best = max(seconds(group) for size in range(1, 10)
                   for group in combinations(passes, size)
                   if not any(overlaps(a, b) for a, b in combinations(group, 2)))
        chosen = best_schedule(passes)
        assert seconds(chosen) == best
        assert not any(overlaps(a, b) for a, b in combinations(chosen, 2))


def test_sql_finds_clashes_and_gaps():
    passes = [make(0, 600, 1, 1), make(300, 900, 2, 2), make(4500, 5100, 3, 1)]
    assign_antennas(passes)
    db = sqlite3.connect(":memory:")
    db.executescript((ROOT / "sql/schema.sql").read_text())
    db.execute("INSERT INTO stations VALUES (1,'Here',0,0),(2,'Unseen',80,0)")
    db.execute("""INSERT INTO satellites VALUES
                  (1,'A','F','Optical',97,500,'x'),(2,'B','F','Optical',97,500,'x')""")
    db.executemany("""INSERT INTO passes VALUES (:pass_id,:satellite_id,:station_id,
                      :start_ts,:end_ts,:max_elevation,:antenna)""", passes)
    run = lambda name: db.execute((ROOT / f"sql/{name}.sql").read_text()).fetchall()
    assert run("clashes") == [("Here", "A", "B", 300, 5.0)]
    # 3 passes, 2 in a clash, 2 taken, 1 for a second antenna, none lost
    assert run("station_summary")[0][:6] == ("Here", 3, 2, 2, 1, 0)
    # a station with no passes is listed with zeros
    assert run("station_summary")[1] == ("Unseen", 0, 0, 0, 0, 0, 0, 0, 0)
    # gap runs from 900 to 4500 seconds = 1 hour; a station with no passes still appears
    assert run("fleet_station") == [("F", "Here", 3, 30.0, 1.0), ("F", "Unseen", 0, 0.0, None)]


def test_antenna_needs_time_to_turn():
    assert len(best_schedule([make(0, 600), make(660, 1260)])) == 1


def test_story_picks_a_real_clash_or_nothing():
    apart = [make(0, 600, 1, 43890), make(5000, 5600, 2, 39084)]
    assign_antennas(apart)
    assert pick_clash(apart, 0, 7) is None

    day = 86400
    today = [make(100, 700, 1, 43890), make(200, 900, 2, 39084)]
    later = [make(2 * day, 2 * day + 600, 3, 43890), make(2 * day + 300, 2 * day + 1000, 4, 39084)]
    assign_antennas(today + later)
    taken, missed = pick_clash(today + later, 0, 7)
    assert (taken["pass_id"], missed["pass_id"]) == (4, 3)  # tomorrow or later beats today
