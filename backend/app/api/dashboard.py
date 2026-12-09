from fastapi import APIRouter, Query
from app.services.sample_data import (
    generate_temperature_grid, generate_vegetation_grid,
    generate_recommendations, get_dashboard_summary,
)
from app.services.gee_service import get_gee_status
import time

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])

# ── Simple in-memory cache ────────────────────────────────────────────────────
# The overview summary is built from sample data so it loads instantly.
# We cache it for 10 minutes so repeat visits are even faster.
_summary_cache: dict = {}
_CACHE_TTL = 600  # seconds


@router.get("/summary")
def get_dashboard_summary_endpoint():
    """
    Returns overview KPI summary.
    Uses fast sample data — this page is a summary, not a live analysis.
    Live GEE data is fetched only when the user explicitly runs an analysis
    (Global Analysis page, or the individual Heatmap/Vegetation pages).
    """
    now = time.time()
    if _summary_cache.get("ts") and now - _summary_cache["ts"] < _CACHE_TTL:
        return _summary_cache["data"]

    # Build from sample data — instant, no GEE call
    temp_grids = generate_temperature_grid()
    veg_grids  = generate_vegetation_grid()
    recs       = generate_recommendations(temp_grids, veg_grids, [])
    summary    = get_dashboard_summary(temp_grids, veg_grids, recs)

    gee_status = get_gee_status()
    summary["data_mode"]     = "sample"  # overview always shows sample summary
    summary["gee_connected"] = gee_status["connected"]
    summary["note"] = (
        "Overview statistics are based on Bengaluru sample data. "
        "Use Global Analysis or individual pages to fetch live satellite data."
    )

    _summary_cache["data"] = summary
    _summary_cache["ts"]   = now
    return summary


@router.get("/gee-status")
def gee_status_endpoint():
    return get_gee_status()
