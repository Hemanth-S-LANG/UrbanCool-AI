from fastapi import APIRouter
from app.services.sample_data import generate_vegetation_grid

router = APIRouter(prefix="/api/vegetation", tags=["Vegetation"])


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
                "ndvi": g["ndvi"],
                "ndbi": g["ndbi"],
                "ndwi": g["ndwi"],
                "vegetation_percentage": g["vegetation_percentage"],
            }
        })
    return {"type": "FeatureCollection", "features": features, "data_mode": "sample"}


@router.get("/ndvi/{analysis_id}")
def get_ndvi_map(analysis_id: int):
    seed = analysis_id if analysis_id > 0 else 42
    grids = generate_vegetation_grid(seed=seed)
    return _to_geojson(grids)


@router.get("/statistics/{analysis_id}")
def get_vegetation_statistics(analysis_id: int):
    seed = analysis_id if analysis_id > 0 else 42
    grids = generate_vegetation_grid(seed=seed)
    ndvis = [g["ndvi"] for g in grids]
    total = len(grids)

    dense_veg = sum(1 for n in ndvis if n > 0.5)
    moderate_veg = sum(1 for n in ndvis if 0.3 <= n <= 0.5)
    low_veg = sum(1 for n in ndvis if 0.1 <= n < 0.3)
    built = sum(1 for n in ndvis if n < 0.1)

    ndvi_dist = [
        {"category": "Dense Vegetation (NDVI > 0.5)", "count": dense_veg, "pct": round(dense_veg/total*100,1)},
        {"category": "Moderate Vegetation (0.3-0.5)", "count": moderate_veg, "pct": round(moderate_veg/total*100,1)},
        {"category": "Sparse Vegetation (0.1-0.3)", "count": low_veg, "pct": round(low_veg/total*100,1)},
        {"category": "Built-up / Bare (< 0.1)", "count": built, "pct": round(built/total*100,1)},
    ]

    return {
        "analysis_id": analysis_id,
        "data_mode": "sample",
        "avg_ndvi": round(sum(ndvis) / len(ndvis), 3),
        "max_ndvi": round(max(ndvis), 3),
        "min_ndvi": round(min(ndvis), 3),
        "vegetation_coverage_pct": round((dense_veg + moderate_veg) / total * 100, 1),
        "low_vegetation_pct": round(low_veg / total * 100, 1),
        "built_up_pct": round(built / total * 100, 1),
        "ndvi_distribution": ndvi_dist,
        "total_grids": total,
    }
