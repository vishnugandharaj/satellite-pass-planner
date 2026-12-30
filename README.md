# Satellite pass planner

**[Open the live dashboard](https://vishnugandharaj.github.io/satellite-pass-planner/)** (rebuilt daily from public orbit data)

![The dashboard: headline finding and a six-hour timeline of passes at each station](site/preview.png)

**When can each ground station talk to each satellite over the next 7 days, and where does one antenna have to choose between two?**

This project turns public orbit data into a contact schedule for 15 Earth-observation satellites (Axelspace, Synspective, iQPS, Sentinel-2 and Landsat) and 5 example ground stations.

[Watch the 2-minute walkthrough video](docs/satellite-pass-planner.mp4)

## How it works

| Step | File | What it does |
|---|---|---|
| 1. Fetch | `fetch_orbits.py` | Downloads the latest orbits from CelesTrak and checks them. A satellite missing from the download uses its saved orbit, and is left out if that is over 5 days old |
| 2. Predict | `predict_passes.py` | Finds when each satellite is at least 10° above each station's horizon, using Skyfield and the SGP4 orbit model |
| 3. Schedule | `schedule.py` | Picks the non-overlapping passes that give one antenna the most contact time, then repeats on the leftovers for a second antenna |
| 4. Analyse | `sql/` | Star schema in SQLite, with queries for clashes, station load and longest gaps (CTEs, a self-join and a window function) |
| 5. Show | `site/index.html` | A dashboard with no server; `build.py` writes its data file |

## Run it

```
pip install -r requirements.txt
python build.py
```

Then open `site/index.html`. Satellites, stations and rules are all in `config.py`.

The tables are also saved as CSV files in `data/`. In Power BI, load `passes`, `satellites` and `stations`, and join them on `satellite_id` and `station_id`. Times are Unix seconds in UTC.

## Is it right?

- `python -m pytest` compares the scheduler with trying every combination on 150 small random cases, and checks the SQL on a hand-worked example.
- `python tests/check_against_ephem.py` recalculates the pass times with PyEphem, a separate library. On the 27 Dec 2026 data, 1,936 passes from 14 satellites agreed to within 1 second. This checks the calculation, not the real-world accuracy of the orbit data.

## Limits

- The stations are illustrative locations, not any operator's real network. This project is not affiliated with the operators.
- A pass is a chance to talk, not a real booking. Radio licences, weather and hills are ignored. Antenna turning time is assumed to be 2 minutes.
- Public orbit data gets less exact with age, so passes near day 7 are less certain than today's.
- The second-antenna figure is a slightly cautious estimate, because it fills antenna 1 first instead of planning both together.

Orbit data: [CelesTrak](https://celestrak.org). Map outline: Natural Earth, via world-atlas.
