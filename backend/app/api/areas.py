from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text
from app.database.connection import get_db

router = APIRouter(prefix="/api/areas", tags=["Study Areas"])


@router.get("")
def list_study_areas(db: Session = Depends(get_db)):
    result = db.execute(text(
        "SELECT id, city_name, state, country, center_lat, center_lon, created_at "
        "FROM study_areas ORDER BY id"
    ))
    rows = result.mappings().all()
    return [dict(r) for r in rows]


@router.get("/{area_id}")
def get_study_area(area_id: int, db: Session = Depends(get_db)):
    result = db.execute(text(
        "SELECT * FROM study_areas WHERE id = :id"
    ), {"id": area_id})
    row = result.mappings().first()
    if not row:
        raise HTTPException(status_code=404, detail="Study area not found")
    return dict(row)
