from fastapi import APIRouter
from app.services.sample_data import generate_temperature_grid, classify_heat_risk
from typing import Any, Dict

router = APIRouter(prefix="/api/temperature", tags=["Temperature"])


def _to_geojson(grids):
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
            }
        })
    return {"type": "FeatureCollection", "features": features, "data_mode": "sample"}


@router.get("/heatmap/{analysis_id}")
def get_temperature_heatmap(analysis_id: int):
    seed = analysis_id if analysis_id > 0 else 42
    grids = generate_temperature_grid(seed=seed)
    return _to_geojson(grids)


@router.get("/statistics/{analysis_id}")
def get_temperature_statistics(analysis_id: int):
    seed = analysis_id if analysis_id > 0 else 42
    grids = generate_temperature_grid(seed=seed)
    temps = [g["surface_temperature"] for g in grids]
    risk_counts = {"low": 0, "moderate": 0, "high": 0, "very_high": 0}
    for g in grids:
        risk_counts[g["heat_risk"]] += 1

    # Temperature distribution buckets
    buckets = {}
    for t in temps:
        b = f"{int(t)}-{int(t)+1}°C"
        buckets[b] = buckets.get(b, 0) + 1

    dist = [{"range": k, "count": v} for k, v in sorted(buckets.items())]

    return {
        "analysis_id": analysis_id,
        "data_mode": "sample",
        "avg_temperature": round(sum(temps) / len(temps), 2),
        "max_temperature": round(max(temps), 2),
        "min_temperature": round(min(temps), 2),
        "std_deviation": round(
            (sum((t - sum(temps)/len(temps))**2 for t in temps) / len(temps)) ** 0.5, 2
        ),
        "risk_distribution": risk_counts,
        "temperature_distribution": dist,
        "total_grids": len(grids),
        "note": "LST (Land Surface Temperature) differs from air temperature experienced by humans.",
    }
