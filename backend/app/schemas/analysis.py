from pydantic import BaseModel
from typing import Optional, List, Any, Dict
from datetime import date


class AnalyzeRequest(BaseModel):
    study_area_id: int = 1
    start_date: date
    end_date: date
    satellite_source: str = "Landsat8"


class AnalysisStatusResponse(BaseModel):
    analysis_id: int
    status: str
    data_mode: str
    message: str


class DashboardSummary(BaseModel):
    city: str
    state: str
    data_mode: str
    avg_temperature: float
    max_temperature: float
    min_temperature: float
    vegetation_coverage_pct: float
    built_up_area_pct: float
    total_grids: int
    hotspot_count: int
    green_space_recommendations: int
    risk_distribution: Dict[str, int]
    avg_ndvi: float


class TemperatureGridItem(BaseModel):
    grid_id: str
    latitude: float
    longitude: float
    surface_temperature: float
    heat_risk: str
    ndvi: float
    geometry_geojson: Dict[str, Any]


class VegetationGridItem(BaseModel):
    grid_id: str
    latitude: float
    longitude: float
    ndvi: float
    ndbi: float
    ndwi: float
    vegetation_percentage: float
    geometry_geojson: Dict[str, Any]


class LandCoverItem(BaseModel):
    grid_id: str
    latitude: float
    longitude: float
    land_cover_class: str
    confidence: float
    geometry_geojson: Dict[str, Any]


class RecommendationItem(BaseModel):
    grid_id: str
    latitude: float
    longitude: float
    suitability_score: float
    priority_level: str
    heat_score: float
    vegetation_deficiency: float
    open_land_score: float
    accessibility_score: float
    recommendation: str
    explanation: str
    geometry_geojson: Dict[str, Any]


class HistoricalRecord(BaseModel):
    date: str
    avg_temperature: float
    max_temperature: float
    avg_ndvi: float
    vegetation_pct: float
    hotspot_count: int
    cloud_percentage: float


class GeoJSONFeatureCollection(BaseModel):
    type: str = "FeatureCollection"
    features: List[Dict[str, Any]]
    data_mode: str = "sample"
    metadata: Optional[Dict[str, Any]] = None
