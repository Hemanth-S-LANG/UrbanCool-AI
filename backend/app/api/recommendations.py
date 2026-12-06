from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse
from app.services.sample_data import (
    generate_temperature_grid,
    generate_vegetation_grid,
    generate_land_cover_grid,
    generate_recommendations,
)

router = APIRouter(prefix="/api/recommendations", tags=["Recommendations"])

PRIORITY_COLORS = {
    "critical": "#dc2626",
    "high":     "#ea580c",
    "moderate": "#ca8a04",
    "low":      "#16a34a",
}


@router.get("/{analysis_id}")
def get_recommendations(analysis_id: int):
    seed = analysis_id if analysis_id > 0 else 42
    temp_grids = generate_temperature_grid(seed=seed)
    veg_grids = generate_vegetation_grid(seed=seed)
    land_grids = generate_land_cover_grid(seed=seed)
    recs = generate_recommendations(temp_grids, veg_grids, land_grids, seed=seed)

    features = []
    for r in recs:
        features.append({
            "type": "Feature",
            "geometry": {
                "type": "Point",
                "coordinates": [r["longitude"], r["latitude"]],
            },
            "properties": {
                "grid_id": r["grid_id"],
                "location_name": r.get("location_name", ""),
                "land_cover": r.get("land_cover", ""),
                "suitability_score": r["suitability_score"],
                "priority_level": r["priority_level"],
                "heat_score": r["heat_score"],
                "vegetation_deficiency": r["vegetation_deficiency"],
                "open_land_score": r["open_land_score"],
                "accessibility_score": r["accessibility_score"],
                "recommendation": r["recommendation"],
                "explanation": r["explanation"],
                "color": PRIORITY_COLORS.get(r["priority_level"], "#aaa"),
            }
        })

    priority_counts: dict = {}
    for r in recs:
        p = r["priority_level"]
        priority_counts[p] = priority_counts.get(p, 0) + 1

    return JSONResponse(content={
        "type": "FeatureCollection",
        "features": features,
        "data_mode": "sample",
        "total_recommendations": len(recs),
        "priority_distribution": priority_counts,
        "note": "Scores indicate potential suitability based on environmental factors. Not verified land ownership or guaranteed cooling outcomes.",
        "scoring_weights": {
            "heat_score": 0.35,
            "vegetation_deficiency": 0.25,
            "open_land_suitability": 0.25,
            "accessibility": 0.15,
        },
    }, media_type="application/json; charset=utf-8")


@router.get("/{analysis_id}/{grid_id}")
def get_recommendation_detail(analysis_id: int, grid_id: str):
    seed = analysis_id if analysis_id > 0 else 42
    temp_grids = generate_temperature_grid(seed=seed)
    veg_grids = generate_vegetation_grid(seed=seed)
    land_grids = generate_land_cover_grid(seed=seed)
    recs = generate_recommendations(temp_grids, veg_grids, land_grids, seed=seed)

    for r in recs:
        if r["grid_id"] == grid_id:
            return r
    raise HTTPException(status_code=404, detail="Recommendation not found")
