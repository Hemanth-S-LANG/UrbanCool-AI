"""
Maps human-friendly season/year selections to satellite date ranges.
Landsat passes every 16 days, Sentinel-2 every 5 days.
We average across a season for cleaner, cloud-free composites.
"""

SEASONS = {
    "summer_2024":  {"label": "Summer 2024 (Mar–May)",   "start": "2024-03-01", "end": "2024-05-31"},
    "monsoon_2024": {"label": "Monsoon 2024 (Jun–Sep)",   "start": "2024-06-01", "end": "2024-09-30"},
    "winter_2024":  {"label": "Winter 2024 (Oct–Feb)",    "start": "2024-10-01", "end": "2025-02-28"},
    "summer_2023":  {"label": "Summer 2023 (Mar–May)",   "start": "2023-03-01", "end": "2023-05-31"},
    "monsoon_2023": {"label": "Monsoon 2023 (Jun–Sep)",   "start": "2023-06-01", "end": "2023-09-30"},
    "winter_2023":  {"label": "Winter 2023 (Oct–Feb)",    "start": "2023-10-01", "end": "2024-02-28"},
    "summer_2022":  {"label": "Summer 2022 (Mar–May)",   "start": "2022-03-01", "end": "2022-05-31"},
    "annual_2024":  {"label": "Full Year 2024",           "start": "2024-01-01", "end": "2024-12-31"},
    "annual_2023":  {"label": "Full Year 2023",           "start": "2023-01-01", "end": "2023-12-31"},
}

DEFAULT_SEASON = "summer_2024"


def get_date_range(season_key: str) -> tuple[str, str]:
    s = SEASONS.get(season_key, SEASONS[DEFAULT_SEASON])
    return s["start"], s["end"]
