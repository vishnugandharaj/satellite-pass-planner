"""Step 3: one antenna can follow one satellite, so choose which passes to take."""
from bisect import bisect_right
from config import TURNAROUND_SECONDS

def best_schedule(passes):
    """Pick non-overlapping passes with the most total contact time.

    This is "weighted interval scheduling". Sort passes by end time. For each
    pass there are two choices: skip it, or take it and add the best result
    that finished before it started. Keep whichever total is larger.
    """
    passes = sorted(passes, key=lambda p: p["end_ts"])
    ends = [p["end_ts"] for p in passes]
    best = [0]       # best[i] = most seconds possible using only the first i passes
    earlier = []     # earlier[i] = how many passes finish before pass i starts
    for i, p in enumerate(passes):
        earlier.append(bisect_right(ends, p["start_ts"] - TURNAROUND_SECONDS, 0, i))
        take = p["end_ts"] - p["start_ts"] + best[earlier[i]]
        best.append(max(best[i], take))

    chosen, i = [], len(passes)
    while i > 0:                       # walk backwards to see which were taken
        if best[i] == best[i - 1]:
            i -= 1
        else:
            chosen.append(passes[i - 1])
            i = earlier[i - 1]
    return chosen[::-1]


def assign_antennas(passes):
    """Set p["antenna"]: 1 = today's antenna, 2 = only a second one could, None = lost."""
    for p in passes:
        p["antenna"] = None
    for station_id in {p["station_id"] for p in passes}:
        waiting = [p for p in passes if p["station_id"] == station_id]
        for antenna in (1, 2):
            for p in best_schedule(waiting):
                p["antenna"] = antenna
            waiting = [p for p in waiting if p["antenna"] is None]
