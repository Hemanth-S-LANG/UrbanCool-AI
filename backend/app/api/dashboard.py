from fastapi import APIRouter, Query
from app.services.sample_data import (
    generate_temperature_grid, generate_vegetation_grid,
    generate_recommendations, get_dashboard_summary,
)
from app.services.gee_service import (
    fetch_lst_grid, fetch_vegetation_grid,
    fetch_land_cover_grid, get_gee_status,
)

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/summary")
def get_dashboard_summary_endpoint(
    start_date: str = Query("2024-03-01"),
    end_date: str = Query("2024-05-30"),
):
    gee_status = get_gee_status()
    data_mode = "sample"
    temp_grids = None
    veg_grids = None

    if gee_status["connected"]:
        temp_grids = fetch_lst_grid(start_date, end_date)
        veg_grids = fetch_vegetation_grid(start_date, end_date)
        if temp_grids and veg_grids:
            data_mode = "live"

    if not temp_grids:
        temp_grids = generate_temperature_grid()
    if not veg_grids:
        veg_grids = generate_vegetation_grid()

    recs = generate_recommendations(temp_grids, veg_grids, [])
    summary = get_dashboard_summary(temp_grids, veg_grids, recs)
    summary["data_mode"] = data_mode
    summary["gee_connected"] = gee_status["connected"]
    return summary


@router.get("/gee-status")
def gee_status_endpoint():
    return get_gee_status()
