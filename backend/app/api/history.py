from fastapi import APIRouter
from app.services.sample_data import get_historical_data

router = APIRouter(prefix="/api/history", tags=["History"])


@router.get("/{area_id}")
def get_history(area_id: int):
    records = get_historical_data()
    return {
        "area_id": area_id,
        "city": "Bengaluru",
        "data_mode": "sample",
        "records": records,
        "note": "Historical data based on published Bengaluru UHI research. Temperature shown is LST, not air temperature.",
    }
