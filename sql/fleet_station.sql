-- Every fleet x station pair, INCLUDING pairs with no passes (that is a finding too).
-- Longest gap = longest wait between one pass ending and the next one starting.
WITH fleets AS (SELECT DISTINCT fleet FROM satellites),
fleet_passes AS (
    SELECT s.fleet, p.station_id, p.start_ts, p.end_ts,
           -- latest end among all EARLIER passes, because passes can overlap
           MAX(p.end_ts) OVER (PARTITION BY s.fleet, p.station_id
                               ORDER BY p.start_ts, p.pass_id
                               ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) AS last_end
    FROM passes p JOIN satellites s ON s.satellite_id = p.satellite_id
)
SELECT f.fleet, st.name AS station,
       COUNT(fp.start_ts) AS passes,
       ROUND(COALESCE(SUM(fp.end_ts - fp.start_ts), 0) / 60.0, 1) AS contact_min,
       ROUND(MAX(MAX(fp.start_ts - fp.last_end, 0)) / 3600.0, 1) AS longest_gap_h
FROM fleets f
CROSS JOIN stations st
LEFT JOIN fleet_passes fp ON fp.fleet = f.fleet AND fp.station_id = st.station_id
GROUP BY f.fleet, st.station_id
ORDER BY f.fleet, st.station_id;
