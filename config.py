"""Everything you might want to change lives here: satellites, stations, rules."""

FORECAST_DAYS = 7
MIN_ELEVATION_DEG = 10  # a pass counts once the satellite is this high above the horizon
MAX_ORBIT_AGE_DAYS = 5  # leave a satellite out if its orbit was measured longer ago than this
TURNAROUND_SECONDS = 120

# CelesTrak is searched once per name, then we keep only the satellites listed below.
CELESTRAK_NAMES = ["GRUS", "STRIX", "QPS-SAR", "SENTINEL-2", "LANDSAT"]

# catalogue number -> (short name, fleet, sensor)
SATELLITES = {
    43890: ("GRUS-1A", "Axelspace", "Optical"),
    69885: ("GRUS-3A", "Axelspace", "Optical"),
    69891: ("GRUS-3C", "Axelspace", "Optical"),
    69898: ("GRUS-3E", "Axelspace", "Optical"),
    53815: ("StriX-1", "Synspective", "Radar"),
    59224: ("StriX-3", "Synspective", "Radar"),
    69177: ("StriX-7", "Synspective", "Radar"),
    100561: ("StriX-9", "Synspective", "Radar"),
    60542: ("QPS-SAR-8", "iQPS", "Radar"),
    63205: ("QPS-SAR-9", "iQPS", "Radar"),
    66316: ("QPS-SAR-14", "iQPS", "Radar"),
    42063: ("Sentinel-2B", "Sentinel/Landsat", "Optical"),
    60989: ("Sentinel-2C", "Sentinel/Landsat", "Optical"),
    39084: ("Landsat 8", "Sentinel/Landsat", "Optical"),
    49260: ("Landsat 9", "Sentinel/Landsat", "Optical"),
}

# Illustrative locations (town-level coordinates), NOT any company's real network.
# id -> (name, latitude, longitude, height in metres)
STATIONS = {
    1: ("Svalbard", 78.22, 15.65, 50),
    2: ("Hokkaido", 42.50, 143.44, 90),
    3: ("Tokyo", 35.68, 139.69, 40),
    4: ("Bengaluru", 12.97, 77.59, 920),
    5: ("Brisbane", -27.47, 153.03, 30),
}


def check_settings(days, min_elevation, stations):
    """Stop early with a clear message if a setting can't be right."""
    if not isinstance(days, int) or days < 1:
        raise ValueError("FORECAST_DAYS must be a whole number, 1 or more.")
    if not 0 <= min_elevation < 90:
        raise ValueError("MIN_ELEVATION_DEG must be from 0 up to (not including) 90.")
    if not stations:
        raise ValueError("STATIONS is empty. Add at least one station.")
    for name, latitude, longitude, _ in stations.values():
        if not -90 <= latitude <= 90:
            raise ValueError(f"{name}: latitude {latitude} is outside -90 to 90. "
                             "Are latitude and longitude swapped?")
        if not -180 <= longitude <= 180:
            raise ValueError(f"{name}: longitude {longitude} is outside -180 to 180.")
