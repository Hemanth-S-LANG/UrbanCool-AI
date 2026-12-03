from fastapi import APIRouter, Depends, BackgroundTasks
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.database.connection import get_db
from app.schemas.analysis import AnalyzeRequest
from app.services.sample_data import (
    generate_temperature_grid,
    generate_vegetation_grid,
    generate_land_cover_grid,
    generate_recommendations,
)
from datetime import datetime

router = APIRouter(prefix="/api/satellite", tags=["Satellite"])

# In-memory analysis cache (replace with DB in production)
_analysis_cache: dict = {}


def _run_analysis(analysis_id: int, db_url: str):
    """Background task: generate all grids and cache them."""
    seed = analysis_id
    temp_grids = generate_temperature_grid(seed=seed)
    veg_grids = generate_vegetation_grid(seed=seed)
    land_grids = generate_land_cover_grid(seed=seed)
    recs = generate_recommendations(temp_grids, veg_grids, land_grids, seed=seed)

    _analysis_cache[analysis_id] = {
        "status": "completed",
        "temp_grids": temp_grids,
        "veg_grids": veg_grids,
        "land_grids": land_grids,
        "recommendations": recs,
    }


@router.post("/analyze")
def start_analysis(
    req: AnalyzeRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    # Insert analysis record
    result = db.execute(text("""
        INSERT INTO satellite_analyses
            (study_area_id, acquisition_date, satellite_source, status, data_mode)
        VALUES (:area_id, :acq_date, :source, 'processing', 'sample')
        RETURNING id
    """), {
        "area_id": req.study_area_id,
        "acq_date": req.start_date,
        "source": req.satellite_source,
    })
    analysis_id = result.scalar()
    db.commit()

    _analysis_cache[analysis_id] = {"status": "processing"}

    from app.core.config import settings
    background_tasks.add_task(_run_analysis, analysis_id, settings.DATABASE_URL)

    return {
        "analysis_id": analysis_id,
        "status": "processing",
        "data_mode": "sample",
        "message": "Analysis started. Sample data mode — connect GEE credentials for live satellite data.",
    }


@router.get("/status/{analysis_id}")
def get_analysis_status(analysis_id: int):
    cached = _analysis_cache.get(analysis_id)
    if not cached:
        return {"analysis_id": analysis_id, "status": "not_found"}
    return {"analysis_id": analysis_id, "status": cached["status"], "data_mode": "sample"}


@router.get("/results/{analysis_id}")
def get_analysis_results(analysis_id: int):
    cached = _analysis_cache.get(analysis_id)
    if not cached or cached["status"] != "completed":
        return {"analysis_id": analysis_id, "status": cached.get("status", "not_found") if cached else "not_found"}

    return {
        "analysis_id": analysis_id,
        "status": "completed",
        "data_mode": "sample",
        "temperature_grid_count": len(cached["temp_grids"]),
        "vegetation_grid_count": len(cached["veg_grids"]),
        "land_cover_count": len(cached["land_grids"]),
        "recommendation_count": len(cached["recommendations"]),
    }
