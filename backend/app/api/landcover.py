from fastapi import APIRouter
from app.services.sample_data import generate_land_cover_grid

router = APIRouter(prefix="/api/landcover", tags=["Land Cover"])

LAND_COVER_COLORS = {
    "trees":  "#2d6a4f",
    "grass":  "#95d5b2",
    "built":  "#6b6b6b",
    "bare":   "#d4a373",
    "water":  "#1e6091",
    "shrub":  "#74c69d",
    "crops":  "#b7e4c7",
}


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
                "land_cover_class": g["land_cover_class"],
                "confidence": g["confidence"],
                "color": LAND_COVER_COLORS.get(g["land_cover_class"], "#aaa"),
            }
        })
    return {"type": "FeatureCollection", "features": features, "data_mode": "sample"}


@router.get("/{analysis_id}")
def get_land_cover(analysis_id: int):
    seed = analysis_id if analysis_id > 0 else 42
    grids = generate_land_cover_grid(seed=seed)
    geojson = _to_geojson(grids)

    # Add class statistics
    class_counts: dict = {}
    for g in grids:
        c = g["land_cover_class"]
        class_counts[c] = class_counts.get(c, 0) + 1
    total = len(grids)
    stats = [
        {
            "class": k,
            "count": v,
            "percentage": round(v / total * 100, 1),
            "color": LAND_COVER_COLORS.get(k, "#aaa"),
        }
        for k, v in sorted(class_counts.items(), key=lambda x: -x[1])
    ]

    geojson["statistics"] = stats
    geojson["source"] = "Google Dynamic World (sample mode)"
    return geojson
