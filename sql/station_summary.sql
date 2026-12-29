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
       COUNT(pass_id) AS passes,           -- 0 for a station that sees nothing
       COALESCE(SUM(in_clash), 0) AS passes_in_clash,
       COALESCE(SUM(antenna = 1), 0) AS taken,
       COALESCE(SUM(antenna = 2), 0) AS second_antenna,
       COUNT(pass_id) - COUNT(antenna) AS still_lost,
       ROUND(COALESCE(SUM(minutes), 0), 1) AS possible_min,
       ROUND(COALESCE(SUM(CASE WHEN antenna = 1 THEN minutes END), 0), 1) AS taken_min,
       ROUND(COALESCE(SUM(CASE WHEN antenna = 2 THEN minutes END), 0), 1) AS second_antenna_min
FROM stations st
LEFT JOIN flagged ON flagged.station_id = st.station_id
GROUP BY st.station_id
ORDER BY second_antenna_min DESC, st.name;
