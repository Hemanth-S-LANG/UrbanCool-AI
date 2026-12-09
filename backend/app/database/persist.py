"""
Persists analysis results to PostgreSQL after each GEE run.
Stores study area, satellite analysis record, temperature grids,
vegetation grids, land cover, and green recommendations.
"""

import json
from sqlalchemy import text
from app.database.connection import SessionLocal


def save_analysis(result: dict, bbox: dict, season: str) -> int | None:
    """
    Save a completed analysis result to the database.
    Returns the new satellite_analysis id, or None on failure.
    """
    db = SessionLocal()
    try:
        # 1. Upsert study area (by area_name + bbox)
        area_name = result.get("area_name", "Custom Area")
        center_lat = (bbox["min_lat"] + bbox["max_lat"]) / 2
        center_lon = (bbox["min_lon"] + bbox["max_lon"]) / 2
        boundary = {
            "type": "Polygon",
            "coordinates": [[
                [bbox["min_lon"], bbox["min_lat"]],
                [bbox["max_lon"], bbox["min_lat"]],
                [bbox["max_lon"], bbox["max_lat"]],
                [bbox["min_lon"], bbox["max_lat"]],
                [bbox["min_lon"], bbox["min_lat"]],
            ]]
        }

        area_row = db.execute(text("""
            INSERT INTO study_areas (city_name, state, country, center_lat, center_lon, boundary_geojson)
            VALUES (:city, 'Custom', 'Global', :clat, :clon, :geojson::jsonb)
            ON CONFLICT DO NOTHING
            RETURNING id
        """), {
            "city": area_name, "clat": center_lat, "clon": center_lon,
            "geojson": json.dumps(boundary)
        }).fetchone()

        if area_row:
            area_id = area_row[0]
        else:
            area_id = db.execute(text(
                "SELECT id FROM study_areas WHERE city_name = :city ORDER BY id DESC LIMIT 1"
            ), {"city": area_name}).scalar() or 1

        # 2. Create satellite_analyses record
        stats = result.get("statistics", {})
        analysis_row = db.execute(text("""
            INSERT INTO satellite_analyses
                (study_area_id, acquisition_date, satellite_source, cloud_percentage, status, data_mode)
            VALUES (:area_id, CURRENT_DATE, 'Landsat8/9+Sentinel2', 0, 'completed', :mode)
            RETURNING id
        """), {"area_id": area_id, "mode": result.get("data_mode", "sample")}).fetchone()
        analysis_id = analysis_row[0]

        # 3. Temperature grids (sample up to 100 records)
        temp_features = result.get("temperature_layer", {}).get("features", [])
        for feat in temp_features[:100]:
            p = feat.get("properties", {})
            db.execute(text("""
                INSERT INTO temperature_grids
                    (analysis_id, grid_id, latitude, longitude, surface_temperature, heat_risk, geometry_geojson)
                VALUES (:aid, :gid, :lat, :lon, :temp, :risk, :geom::jsonb)
            """), {
                "aid": analysis_id, "gid": p.get("grid_id"),
                "lat": p.get("latitude"), "lon": p.get("longitude"),
                "temp": p.get("surface_temperature"), "risk": p.get("heat_risk"),
                "geom": json.dumps(feat.get("geometry", {}))
            })

        # 4. Vegetation grids (sample up to 100)
        veg_features = result.get("vegetation_layer", {}).get("features", [])
        for feat in veg_features[:100]:
            p = feat.get("properties", {})
            db.execute(text("""
                INSERT INTO vegetation_analysis
                    (analysis_id, grid_id, latitude, longitude, ndvi, ndbi, ndwi, vegetation_percentage, geometry_geojson)
                VALUES (:aid, :gid, :lat, :lon, :ndvi, :ndbi, :ndwi, :vegpct, :geom::jsonb)
            """), {
                "aid": analysis_id, "gid": p.get("grid_id"),
                "lat": p.get("latitude"), "lon": p.get("longitude"),
                "ndvi": p.get("ndvi"), "ndbi": p.get("ndbi", 0),
                "ndwi": p.get("ndwi", 0),
                "vegpct": p.get("vegetation_percentage", 0),
                "geom": json.dumps(feat.get("geometry", {}))
            })

        # 5. Land cover (sample up to 100)
        lc_features = result.get("landcover_layer", {}).get("features", [])
        for feat in lc_features[:100]:
            p = feat.get("properties", {})
            db.execute(text("""
                INSERT INTO land_cover
                    (analysis_id, grid_id, latitude, longitude, land_cover_class, confidence, geometry_geojson)
                VALUES (:aid, :gid, :lat, :lon, :cls, :conf, :geom::jsonb)
            """), {
                "aid": analysis_id, "gid": p.get("grid_id"),
                "lat": p.get("latitude"), "lon": p.get("longitude"),
                "cls": p.get("land_cover_class"), "conf": p.get("confidence", 0.85),
                "geom": json.dumps(feat.get("geometry", {}))
            })

        # 6. Green recommendations (top 20)
        rec_features = result.get("recommendations", {}).get("features", [])
        for feat in rec_features[:20]:
            p = feat.get("properties", {})
            db.execute(text("""
                INSERT INTO green_recommendations
                    (analysis_id, grid_id, latitude, longitude,
                     suitability_score, priority_level, recommendation, explanation, geometry_geojson)
                VALUES (:aid, :gid, :lat, :lon, :score, :priority, :reco, :explain, :geom::jsonb)
            """), {
                "aid": analysis_id, "gid": p.get("grid_id"),
                "lat": p.get("latitude"), "lon": p.get("longitude"),
                "score": p.get("suitability_score"),
                "priority": p.get("priority", ""),
                "reco": p.get("action", ""),
                "explain": p.get("explanation", ""),
                "geom": json.dumps(feat.get("geometry", {}))
            })

        # 7. Summary metrics in analysis_history
        for metric, value in [
            ("avg_temperature", stats.get("avg_temperature", 0)),
            ("max_temperature", stats.get("max_temperature", 0)),
            ("hotspot_count",   stats.get("hotspot_count", 0)),
            ("avg_ndvi",        stats.get("avg_ndvi", 0)),
        ]:
            db.execute(text("""
                INSERT INTO analysis_history (analysis_id, metric_name, metric_value)
                VALUES (:aid, :name, :value)
            """), {"aid": analysis_id, "name": metric, "value": value})

        db.commit()
        print(f"Analysis {analysis_id} saved to PostgreSQL — area: {area_name}")
        return analysis_id

    except Exception as e:
        db.rollback()
        print(f"DB save failed: {e}")
        return None
    finally:
        db.close()


def get_analysis_history(limit: int = 10) -> list:
    """Return recent analyses from the database."""
    db = SessionLocal()
    try:
        rows = db.execute(text("""
            SELECT
                sa.id, sa.acquisition_date, sa.data_mode, sa.status,
                st.city_name,
                ROUND(CAST(AVG(CASE WHEN ah.metric_name = 'avg_temperature'
                    THEN ah.metric_value END) AS numeric), 2) AS avg_temp,
                ROUND(CAST(AVG(CASE WHEN ah.metric_name = 'avg_ndvi'
                    THEN ah.metric_value END) AS numeric), 3) AS avg_ndvi,
                MAX(CASE WHEN ah.metric_name = 'hotspot_count'
                    THEN ah.metric_value END)::int AS hotspots
            FROM satellite_analyses sa
            JOIN study_areas st ON st.id = sa.study_area_id
            LEFT JOIN analysis_history ah ON ah.analysis_id = sa.id
            GROUP BY sa.id, sa.acquisition_date, sa.data_mode, sa.status, st.city_name
            ORDER BY sa.id DESC
            LIMIT :limit
        """), {"limit": limit}).mappings().all()
        return [dict(r) for r in rows]
    finally:
        db.close()
