from fastapi import APIRouter, Query
from app.services.sample_data import generate_temperature_grid
from app.services.gee_service import fetch_lst_grid, get_gee_status
import time

router = APIRouter(prefix="/api/temperature", tags=["Temperature"])

# Cache per (start_date, end_date) key — TTL 10 minutes
_heatmap_cache: dict = {}
_CACHE_TTL = 600


def _to_geojson(grids, data_mode="sample"):
    features = []
    for g in grids:
        features.append({
            "type": "Feature",
            "geometry": g["geometry_geojson"],
            "properties": {
                "grid_id": g["grid_id"],
                "latitude": g["latitude"],
                "longitude": g["longitude"],
                "surface_temperature": g["surface_temperature"],
                "heat_risk": g["heat_risk"],
                "ndvi": g["ndvi"],
                "data_source": g.get("data_source", "sample"),
                "date_range": g.get("date_range", ""),
            }
        })
    return {"type": "FeatureCollection", "features": features, "data_mode": data_mode}


def _get_grids(start_date: str, end_date: str):
    """Return grids from cache, GEE, or sample — in that order."""
    cache_key = f"{start_date}_{end_date}"
    now = time.time()

    if cache_key in _heatmap_cache:
        entry = _heatmap_cache[cache_key]
        if now - entry["ts"] < _CACHE_TTL:
            return entry["grids"], entry["mode"]

    # Try live GEE
    gee_status = get_gee_status()
    if gee_status["connected"]:
        live = fetch_lst_grid(start_date, end_date)
        if live:
            _heatmap_cache[cache_key] = {"grids": live, "mode": "live", "ts": now}
            return live, "live"

    # Fallback to sample
    grids = generate_temperature_grid()
    _heatmap_cache[cache_key] = {"grids": grids, "mode": "sample", "ts": now}
    return grids, "sample"


@router.get("/heatmap/{analysis_id}")
def get_temperature_heatmap(
    analysis_id: int,
    start_date: str = Query("2024-03-01"),
    end_date: str = Query("2024-05-30"),
):
    grids, mode = _get_grids(start_date, end_date)
    return _to_geojson(grids, data_mode=mode)


@router.get("/statistics/{analysis_id}")
def get_temperature_statistics(
    analysis_id: int,
    start_date: str = Query("2024-03-01"),
    end_date: str = Query("2024-05-30"),
):
    grids, mode = _get_grids(start_date, end_date)
    temps = [g["surface_temperature"] for g in grids]
    risk_counts = {"low": 0, "moderate": 0, "high": 0, "very_high": 0}
    for g in grids:
        risk_counts[g["heat_risk"]] += 1

    buckets: dict = {}
    for t in temps:
        b = f"{int(t)}-{int(t)+1}°C"
        buckets[b] = buckets.get(b, 0) + 1
    dist = [{"range": k, "count": v} for k, v in sorted(buckets.items())]
    avg = sum(temps) / len(temps)

    return {
        "analysis_id": analysis_id,
        "data_mode": mode,
        "avg_temperature": round(avg, 2),
        "max_temperature": round(max(temps), 2),
        "min_temperature": round(min(temps), 2),
        "std_deviation": round((sum((t-avg)**2 for t in temps)/len(temps))**0.5, 2),
        "risk_distribution": risk_counts,
        "temperature_distribution": dist,
        "total_grids": len(grids),
        "note": "LST is not equivalent to air temperature.",
    }
