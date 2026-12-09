from fastapi import APIRouter, Query
from app.services.sample_data import generate_vegetation_grid
from app.services.gee_service import fetch_vegetation_grid, get_gee_status
import time

router = APIRouter(prefix="/api/vegetation", tags=["Vegetation"])

_veg_cache: dict = {}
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
                "ndvi": g["ndvi"],
                "ndbi": g["ndbi"],
                "ndwi": g["ndwi"],
                "vegetation_percentage": g["vegetation_percentage"],
                "data_source": g.get("data_source", "sample"),
            }
        })
    return {"type": "FeatureCollection", "features": features, "data_mode": data_mode}


def _get_grids(start_date: str, end_date: str):
    cache_key = f"{start_date}_{end_date}"
    now = time.time()

    if cache_key in _veg_cache:
        entry = _veg_cache[cache_key]
        if now - entry["ts"] < _CACHE_TTL:
            return entry["grids"], entry["mode"]

    gee_status = get_gee_status()
    if gee_status["connected"]:
        live = fetch_vegetation_grid(start_date, end_date)
        if live:
            _veg_cache[cache_key] = {"grids": live, "mode": "live", "ts": now}
            return live, "live"

    grids = generate_vegetation_grid()
    _veg_cache[cache_key] = {"grids": grids, "mode": "sample", "ts": now}
    return grids, "sample"


@router.get("/ndvi/{analysis_id}")
def get_ndvi_map(
    analysis_id: int,
    start_date: str = Query("2024-03-01"),
    end_date: str = Query("2024-05-30"),
):
    grids, mode = _get_grids(start_date, end_date)
    return _to_geojson(grids, data_mode=mode)


@router.get("/statistics/{analysis_id}")
def get_vegetation_statistics(
    analysis_id: int,
    start_date: str = Query("2024-03-01"),
    end_date: str = Query("2024-05-30"),
):
    grids, mode = _get_grids(start_date, end_date)
    ndvis = [g["ndvi"] for g in grids]
    total = len(grids)
    dense    = sum(1 for n in ndvis if n > 0.5)
    moderate = sum(1 for n in ndvis if 0.3 <= n <= 0.5)
    low      = sum(1 for n in ndvis if 0.1 <= n < 0.3)
    built    = sum(1 for n in ndvis if n < 0.1)

    return {
        "analysis_id": analysis_id,
        "data_mode": mode,
        "avg_ndvi": round(sum(ndvis) / len(ndvis), 3),
        "max_ndvi": round(max(ndvis), 3),
        "min_ndvi": round(min(ndvis), 3),
        "vegetation_coverage_pct": round((dense + moderate) / total * 100, 1),
        "low_vegetation_pct": round(low / total * 100, 1),
        "built_up_pct": round(built / total * 100, 1),
        "ndvi_distribution": [
            {"category": "Dense Vegetation (>0.5)",  "count": dense,    "pct": round(dense/total*100, 1)},
            {"category": "Moderate Vegetation (0.3-0.5)", "count": moderate, "pct": round(moderate/total*100, 1)},
            {"category": "Sparse Vegetation (0.1-0.3)",   "count": low,      "pct": round(low/total*100, 1)},
            {"category": "Built-up / Bare (< 0.1)",       "count": built,    "pct": round(built/total*100, 1)},
        ],
        "total_grids": total,
    }
