"""
AI recommendation endpoint using Groq.
Accepts an optional per-request api_key so each user can supply
their own Groq key — the server key is never used for public deployments.
"""

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Optional
from app.services.gemini_service import (
    gemini_recommend, gemini_area_summary, is_gemini_available
)

router = APIRouter(prefix="/api/gemini", tags=["Groq AI"])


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
    api_key: str = ""   # user-supplied Groq key (optional)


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
    api_key: str = ""   # user-supplied Groq key (optional)


@router.get("/status")
def groq_status():
    """Check if the server-level Groq key is configured."""
    server_available = is_gemini_available()
    return {
        "server_key_available": server_available,
        "model": "openai/gpt-oss-120b (Groq)",
        "provider": "Groq",
        "note": "Users can supply their own free Groq key at console.groq.com",
    }


@router.post("/validate-key")
def validate_key(payload: dict):
    """Let the frontend test if a user-provided key works."""
    key = payload.get("api_key", "").strip()
    if not key:
        return {"valid": False, "message": "No key provided"}
    ok = is_gemini_available(api_key=key)
    return {
        "valid": ok,
        "message": "Key works ✓" if ok else "Key invalid or Groq unreachable",
    }


@router.post("/recommend")
def get_cell_recommendations(req: CellRecommendRequest):
    """
    Get AI recommendations for up to 5 cells.
    Uses req.api_key (user key) if provided, else server key, else returns 503.
    """
    effective_key = req.api_key.strip()
    if not is_gemini_available(api_key=effective_key):
        return JSONResponse(status_code=503, content={
            "error": "No Groq API key available.",
            "setup": "Enter your free Groq key at console.groq.com in the AI Key field on the page.",
        })

    results = []
    for cell in req.cells[:5]:
        rec = gemini_recommend(
            lat=cell.lat, lon=cell.lon,
            surface_temp=cell.surface_temp,
            ndvi=cell.ndvi, ndbi=cell.ndbi, ndwi=cell.ndwi,
            land_cover=cell.land_cover,
            suitability_score=cell.suitability_score,
            area_name=req.area_name,
            season_label=req.season_label,
            api_key=effective_key,
        )
        results.append({
            "grid_id": cell.grid_id,
            "lat": cell.lat,
            "lon": cell.lon,
            "gemini_recommendation": rec,
            "fallback": rec is None,
        })

    return JSONResponse(
        content={"recommendations": results, "powered_by": "Groq (openai/gpt-oss-120b)"},
        media_type="application/json; charset=utf-8"
    )


@router.post("/area-summary")
def get_area_summary(req: AreaSummaryRequest):
    """
    Generate an intelligent area summary paragraph.
    Uses req.api_key (user key) if provided, else server key, else returns None gracefully.
    """
    effective_key = req.api_key.strip()
    if not is_gemini_available(api_key=effective_key):
        return JSONResponse(
            content={"summary": None, "available": False, "powered_by": "Groq"},
            media_type="application/json; charset=utf-8"
        )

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
        api_key=effective_key,
    )

    return JSONResponse(
        content={"summary": summary, "available": summary is not None, "powered_by": "Groq"},
        media_type="application/json; charset=utf-8"
    )
