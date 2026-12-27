-- Pairs of passes at the same station that overlap in time.
-- Two intervals overlap when each one starts before the other ends.
SELECT st.name AS station,
       sa.name AS satellite_a,
       sb.name AS satellite_b,
       MAX(a.start_ts, b.start_ts) AS clash_start_ts,
       ROUND((MIN(a.end_ts, b.end_ts) - MAX(a.start_ts, b.start_ts)) / 60.0, 1) AS overlap_min
FROM passes a
JOIN passes b ON b.station_id = a.station_id
             AND b.pass_id > a.pass_id          -- each pair once, never with itself
             AND a.start_ts < b.end_ts
             AND b.start_ts < a.end_ts
JOIN stations st ON st.station_id = a.station_id
JOIN satellites sa ON sa.satellite_id = a.satellite_id
JOIN satellites sb ON sb.satellite_id = b.satellite_id
ORDER BY clash_start_ts, station, satellite_a, satellite_b;
