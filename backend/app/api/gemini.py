"""
Gemini AI recommendation endpoint.
Called from the frontend after an analysis completes —
passes satellite data for specific cells and gets AI-generated recommendations.
"""

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Optional
from app.services.gemini_service import (
    gemini_recommend, gemini_area_summary, is_gemini_available
)

router = APIRouter(prefix="/api/gemini", tags=["Gemini AI"])


class CellData(BaseModel):
    lat: float
    lon: float
    surface_temp: float
    ndvi: float
    ndbi: float = 0.0
    ndwi: float = 0.0
    land_cover: str = "bare"
    suitability_score: float = 50.0
    grid_id: str = ""


class CellRecommendRequest(BaseModel):
    area_name: str = "Custom Area"
    season_label: str = "Summer 2024"
    cells: List[CellData]


class AreaSummaryRequest(BaseModel):
    area_name: str
    season_label: str
    avg_temp: float
    max_temp: float
    avg_ndvi: float
    hotspot_count: int
    total_grids: int
    land_cover_distribution: dict
    top_recommendations: List[dict] = []


@router.get("/status")
def gemini_status():
    return {
        "available": is_gemini_available(),
        "model": "llama-3.1-8b-instant (Groq)",
        "provider": "Groq",
        "note": "Free tier — 30 requests/minute, 14,400/day. Get key at console.groq.com"
    }


@router.post("/recommend")
def get_cell_recommendations(req: CellRecommendRequest):
    """
    Get Gemini AI recommendations for up to 5 cells at once.
    Each cell gets a unique, data-driven recommendation based on its
    actual satellite measurements.
    """
    if not is_gemini_available():
        return JSONResponse(status_code=503, content={
            "error": "Gemini API not configured.",
            "setup": "Add GEMINI_API_KEY to backend/.env"
        })

    results = []
    # Limit to top 5 to stay within free tier rate limits
    for cell in req.cells[:5]:
        rec = gemini_recommend(
            lat=cell.lat, lon=cell.lon,
            surface_temp=cell.surface_temp,
            ndvi=cell.ndvi, ndbi=cell.ndbi, ndwi=cell.ndwi,
            land_cover=cell.land_cover,
            suitability_score=cell.suitability_score,
            area_name=req.area_name,
            season_label=req.season_label,
        )
        results.append({
            "grid_id": cell.grid_id,
            "lat": cell.lat,
            "lon": cell.lon,
            "gemini_recommendation": rec,
            "fallback": rec is None,
        })

    return JSONResponse(
        content={"recommendations": results, "powered_by": "Gemini 1.5 Flash"},
        media_type="application/json; charset=utf-8"
    )


@router.post("/area-summary")
def get_area_summary(req: AreaSummaryRequest):
    """
    Get Gemini AI to write an intelligent summary paragraph
    for the entire analysed area.
    """
    if not is_gemini_available():
        return JSONResponse(status_code=503, content={
            "error": "Gemini API not configured.",
            "setup": "Add GEMINI_API_KEY to backend/.env"
        })

    summary = gemini_area_summary(
        area_name=req.area_name,
        season_label=req.season_label,
        avg_temp=req.avg_temp,
        max_temp=req.max_temp,
        avg_ndvi=req.avg_ndvi,
        hotspot_count=req.hotspot_count,
        total_grids=req.total_grids,
        land_cover_distribution=req.land_cover_distribution,
        top_recommendations=req.top_recommendations,
    )

    return JSONResponse(
        content={
            "summary": summary,
            "powered_by": "Gemini 1.5 Flash",
            "available": summary is not None,
        },
        media_type="application/json; charset=utf-8"
    )
