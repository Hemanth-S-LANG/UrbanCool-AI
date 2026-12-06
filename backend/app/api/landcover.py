from fastapi import APIRouter, Query
from app.services.sample_data import generate_land_cover_grid
from app.services.gee_service import fetch_land_cover_grid, get_gee_status

router = APIRouter(prefix="/api/landcover", tags=["Land Cover"])

LAND_COVER_COLORS = {
    "trees":  "#166534", "grass": "#86efac", "built": "#6b7280",
    "bare":   "#d97706", "water": "#1d4ed8", "shrub": "#16a34a", "crops": "#a3e635",
}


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
                "land_cover_class": g["land_cover_class"],
                "confidence": g["confidence"],
                "color": LAND_COVER_COLORS.get(g["land_cover_class"], "#aaa"),
                "data_source": g.get("data_source", "sample"),
            }
        })

    # Build stats
    class_counts: dict = {}
    for g in grids:
        c = g["land_cover_class"]
        class_counts[c] = class_counts.get(c, 0) + 1
    total = len(grids)
    stats = [
        {"class": k, "count": v, "percentage": round(v/total*100, 1),
         "color": LAND_COVER_COLORS.get(k, "#aaa")}
        for k, v in sorted(class_counts.items(), key=lambda x: -x[1])
    ]
    return {
        "type": "FeatureCollection",
        "features": features,
        "data_mode": data_mode,
        "statistics": stats,
        "source": "Google Dynamic World V1" if data_mode == "live" else "Google Dynamic World V1 (sample mode)",
    }


@router.get("/{analysis_id}")
def get_land_cover(analysis_id: int, year: int = Query(2024)):
    gee_status = get_gee_status()
    if gee_status["connected"]:
        live = fetch_land_cover_grid(year=year)
        if live:
            return _to_geojson(live, data_mode="live")

    seed = analysis_id if analysis_id > 0 else 42
    return _to_geojson(generate_land_cover_grid(seed=seed), data_mode="sample")
