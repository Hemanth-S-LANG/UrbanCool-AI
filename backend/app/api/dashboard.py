from fastapi import APIRouter
from app.services.sample_data import (
    generate_temperature_grid,
    generate_vegetation_grid,
    generate_recommendations,
    get_dashboard_summary,
)

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary_endpoint():
    temp_grids = generate_temperature_grid()
    veg_grids = generate_vegetation_grid()
    land_grids = []  # not needed for summary
    recs = generate_recommendations(temp_grids, veg_grids, land_grids)
    return get_dashboard_summary(temp_grids, veg_grids, recs)
