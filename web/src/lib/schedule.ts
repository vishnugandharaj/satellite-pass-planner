/**
 * The same scheduler as schedule.py, so the page can answer "what if" questions.
 * schedule.test.ts checks that both give identical answers on the real forecast.
 */
import type { Pass } from "./data";

export type Antenna = 1 | 2 | null;

/** How many of the first `count` values are at or below `limit` (values are sorted). */
function countUpTo(values: number[], limit: number, count: number) {
  let low = 0;
  let high = count;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (values[middle] <= limit) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** Passes one antenna should take for the most contact time ("weighted interval scheduling"). */
export function bestSchedule(input: Pass[], turnaround: number): Pass[] {
  const passes = [...input].sort((a, b) => a.end_ts - b.end_ts);
  const ends = passes.map((p) => p.end_ts);
  const best = [0]; // best[i] = most seconds possible using only the first i passes
  const earlier: number[] = []; // earlier[i] = how many passes finish in time to turn to pass i
  passes.forEach((p, i) => {
    earlier.push(countUpTo(ends, p.start_ts - turnaround, i));
    best.push(Math.max(best[i], p.end_ts - p.start_ts + best[earlier[i]]));
  });

  const chosen: Pass[] = [];
  let i = passes.length;
  while (i > 0) {
    if (best[i] === best[i - 1]) i -= 1;
    else {
      chosen.push(passes[i - 1]);
      i = earlier[i - 1];
    }
  }
  return chosen.reverse();
}

/** pass_id -> which antenna takes it, or null if it is missed. */
export function assignAntennas(passes: Pass[], turnaround: number, antennas: 1 | 2): Map<number, Antenna> {
  const result = new Map<number, Antenna>(passes.map((p) => [p.pass_id, null]));
  for (const station of new Set(passes.map((p) => p.station_id))) {
    let waiting = passes.filter((p) => p.station_id === station);
    for (let antenna = 1; antenna <= antennas; antenna++) {
      for (const p of bestSchedule(waiting, turnaround)) result.set(p.pass_id, antenna as Antenna);
      waiting = waiting.filter((p) => result.get(p.pass_id) === null);
    }
  }
  return result;
}
