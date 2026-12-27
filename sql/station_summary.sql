-- For each station: how busy it is, what one antenna captures, what a second adds.
WITH flagged AS (
    SELECT p.*,
           (p.end_ts - p.start_ts) / 60.0 AS minutes,
           EXISTS (SELECT 1 FROM passes o
                   WHERE o.station_id = p.station_id AND o.pass_id <> p.pass_id
                     AND o.start_ts < p.end_ts AND p.start_ts < o.end_ts) AS in_clash
    FROM passes p
)
SELECT st.name AS station,
       COUNT(*) AS passes,
       SUM(in_clash) AS passes_in_clash,
       SUM(CASE WHEN antenna = 1 THEN 1 ELSE 0 END) AS taken,
       SUM(CASE WHEN antenna = 2 THEN 1 ELSE 0 END) AS second_antenna,
       SUM(CASE WHEN antenna IS NULL THEN 1 ELSE 0 END) AS still_lost,
       ROUND(SUM(minutes), 1) AS possible_min,
       ROUND(SUM(CASE WHEN antenna = 1 THEN minutes ELSE 0 END), 1) AS taken_min,
       ROUND(SUM(CASE WHEN antenna = 2 THEN minutes ELSE 0 END), 1) AS second_antenna_min
FROM flagged
JOIN stations st ON st.station_id = flagged.station_id
GROUP BY st.station_id
ORDER BY second_antenna_min DESC, st.name;
