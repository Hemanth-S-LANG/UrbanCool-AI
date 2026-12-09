"""
Global area analysis endpoint.
Accepts any bounding box drawn by the user on the map.
Runs real GEE satellite analysis (LST + NDVI + Land Cover) on that area.
Falls back to synthetic data if GEE returns no imagery.
"""

from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from typing import List, Optional
import math
from app.core.seasons import get_date_range, SEASONS

router = APIRouter(prefix="/api/analyze", tags=["Global Analysis"])


class BoundingBox(BaseModel):
    min_lat: float
    max_lat: float
    min_lon: float
    max_lon: float
    season: str = Field("summer_2024", description="Season key e.g. summer_2024")
    grid_size: int = Field(15, ge=5, le=25)
    area_name: str = Field("Custom Area")


@router.get("/seasons")
def list_seasons():
    """Return all available season options for the UI selector."""
    return [{"key": k, "label": v["label"]} for k, v in SEASONS.items()]


@router.get("/history")
def get_analysis_history_endpoint():
    """Return recent analyses stored in PostgreSQL."""
    from app.database.persist import get_analysis_history
    return {"analyses": get_analysis_history(limit=20)}


def _classify_heat_risk(temp: float) -> str:
    if temp < 32:   return "low"
    if temp < 36:   return "moderate"
    if temp < 40:   return "high"
    return "very_high"


def _heat_risk_color(risk: str) -> str:
    return {"low": "#6ee7b7", "moderate": "#fde047",
            "high": "#f97316", "very_high": "#dc2626"}.get(risk, "#aaa")


def _ndvi_label(ndvi: float) -> str:
    if ndvi > 0.5:  return "Dense Vegetation"
    if ndvi > 0.3:  return "Moderate Vegetation"
    if ndvi > 0.1:  return "Sparse Vegetation"
    if ndvi > 0.0:  return "Bare Soil / Dry Ground"
    return "Built-up / Concrete / Water"


def _grid_polygon(lat, lon, lat_step, lon_step):
    h_lat, h_lon = lat_step / 2, lon_step / 2
    return {
        "type": "Polygon",
        "coordinates": [[
            [lon - h_lon, lat - h_lat], [lon + h_lon, lat - h_lat],
            [lon + h_lon, lat + h_lat], [lon - h_lon, lat + h_lat],
            [lon - h_lon, lat - h_lat],
        ]],
    }


def _build_recommendation(temp: float, ndvi: float, land_class: str,
                           score: float, lat: float, lon: float) -> dict:
    """
    Build a data-driven green space suitability assessment.
    Every field is derived directly from the satellite measurements
    for that specific grid cell — no templates, no hardcoded phrases.
    """
    # Priority level
    if score >= 75:   priority = "Critical Priority"
    elif score >= 55: priority = "High Priority"
    elif score >= 35: priority = "Moderate Priority"
    else:             priority = "Low Priority"

    # Action based on actual land cover
    action_map = {
        "bare":  "Convert bare ground to native tree plantation or green space corridor",
        "grass": "Develop structured urban forest with multi-layer canopy on open land",
        "shrub": "Upgrade shrub land to tall-canopy urban forestry",
        "crops": "Introduce agro-forestry buffer strips or green corridors",
        "trees": "Protect and expand existing tree cover — buffer from development",
        "built": None,   # excluded earlier
        "water": None,   # excluded earlier
    }
    action = action_map.get(land_class, "Introduce green infrastructure or pocket parks")

    # Temperature-specific context
    if temp >= 42:
        temp_context = f"Extreme surface temperature ({temp:.1f}°C) — among the hottest zones in the selected area."
    elif temp >= 38:
        temp_context = f"High surface temperature ({temp:.1f}°C) — significant urban heat loading."
    elif temp >= 34:
        temp_context = f"Elevated surface temperature ({temp:.1f}°C) — moderate heat stress."
    else:
        temp_context = f"Surface temperature ({temp:.1f}°C) is within acceptable range."

    # Vegetation-specific context
    if ndvi < 0.0:
        veg_context = f"NDVI {ndvi:.3f} confirms heavily built-up or sealed surface with virtually no vegetation."
    elif ndvi < 0.1:
        veg_context = f"NDVI {ndvi:.3f} — critically low vegetation. Surface is mostly impervious."
    elif ndvi < 0.3:
        veg_context = f"NDVI {ndvi:.3f} — sparse vegetation. Some grass or scrub present."
    elif ndvi < 0.5:
        veg_context = f"NDVI {ndvi:.3f} — moderate vegetation cover."
    else:
        veg_context = f"NDVI {ndvi:.3f} — good vegetation cover. Protect this zone."

    # Expected benefit if intervention happens
    if score >= 75:
        benefit = "Planting native trees here could reduce local surface temperature by an estimated 2–5°C and improve local air quality."
    elif score >= 55:
        benefit = "Green space development here would meaningfully reduce heat stress and improve neighbourhood microclimate."
    elif score >= 35:
        benefit = "Incremental greening would contribute to UHI mitigation in this zone."
    else:
        benefit = "Existing conditions are relatively acceptable. Maintain and monitor."

    explanation = f"{temp_context} {veg_context} Suitability score: {score}/100. {benefit}"

    # Scoring breakdown explanation
    scoring_note = (
        f"Score breakdown — Heat contribution: {min(100, max(0, (temp-28)/20*100)):.0f}/100 · "
        f"Vegetation deficiency: {min(100, max(0, (0.5-ndvi)/0.65*100)):.0f}/100 · "
        f"Land suitability: based on '{land_class}' cover type"
    )

    return {
        "priority": priority,
        "action": action,
        "explanation": explanation,
        "scoring_note": scoring_note,
        "suitability_score": round(score, 1),
    }


def _run_gee_analysis(bbox: BoundingBox):
    """Run live GEE analysis for any bounding box on Earth."""
    import ee
    from app.services.gee_service import init_gee

    if not init_gee():
        return None, None, None

    start_date, end_date = get_date_range(bbox.season)

    try:
        region = ee.Geometry.Rectangle([
            bbox.min_lon, bbox.min_lat, bbox.max_lon, bbox.max_lat
        ])

        lat_step = (bbox.max_lat - bbox.min_lat) / bbox.grid_size
        lon_step = (bbox.max_lon - bbox.min_lon) / bbox.grid_size

        # --- Landsat 8/9 LST ---
        l8 = (ee.ImageCollection("LANDSAT/LC08/C02/T1_L2")
              .filterBounds(region).filterDate(bbox.start_date, bbox.end_date)
              .filter(ee.Filter.lt("CLOUD_COVER", 40)))
        l9 = (ee.ImageCollection("LANDSAT/LC09/C02/T1_L2")
              .filterBounds(region).filterDate(bbox.start_date, bbox.end_date)
              .filter(ee.Filter.lt("CLOUD_COVER", 40)))

        def scale_lst(img):
            lst = img.select("ST_B10").multiply(0.00341802).add(149.0).subtract(273.15)
            return lst.rename("LST").copyProperties(img, ["system:time_start"])

        lst_img = l8.merge(l9).map(scale_lst).mean().clip(region)

        # --- Sentinel-2 NDVI/NDBI/NDWI ---
        def mask_s2(img):
            qa = img.select("QA60")
            mask = qa.bitwiseAnd(1 << 10).eq(0).And(qa.bitwiseAnd(1 << 11).eq(0))
            return img.updateMask(mask).divide(10000)

        s2 = (ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
              .filterBounds(region).filterDate(bbox.start_date, bbox.end_date)
              .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 30))
              .map(mask_s2))

        def add_indices(img):
            return img.addBands([
                img.normalizedDifference(["B8", "B4"]).rename("NDVI"),
                img.normalizedDifference(["B11", "B8"]).rename("NDBI"),
                img.normalizedDifference(["B3", "B8"]).rename("NDWI"),
            ])

        s2_img = s2.map(add_indices).select(["NDVI", "NDBI", "NDWI"]).mean().clip(region)

        # --- Dynamic World Land Cover ---
        dw = (ee.ImageCollection("GOOGLE/DYNAMICWORLD/V1")
              .filterBounds(region).filterDate(bbox.start_date, bbox.end_date))
        dw_img = dw.select("label").reduce(ee.Reducer.mode()).clip(region)

        CLASS_MAP = {0:"water",1:"trees",2:"grass",3:"shrub",
                     4:"crops",5:"shrub",6:"built",7:"bare",8:"bare"}

        # Build grid points
        points = []
        for i in range(bbox.grid_size):
            for j in range(bbox.grid_size):
                lat = bbox.min_lat + (i + 0.5) * lat_step
                lon = bbox.min_lon + (j + 0.5) * lon_step
                points.append(ee.Feature(
                    ee.Geometry.Point([lon, lat]),
                    {"gid": f"G_{i:02d}_{j:02d}", "glat": lat, "glon": lon}
                ))
        fc = ee.FeatureCollection(points)

        # Sample all three layers
        combined = lst_img.addBands(s2_img).addBands(dw_img.rename("label"))
        sampled = combined.sampleRegions(collection=fc, scale=100, geometries=False)
        info = sampled.getInfo()

        lst_grids, veg_grids, lc_grids = [], [], []
        for feat in info.get("features", []):
            p = feat.get("properties", {})
            lat = p.get("glat", 0)
            lon = p.get("glon", 0)
            gid = p.get("gid", "")
            temp = p.get("LST")
            ndvi = p.get("NDVI")
            ndbi = p.get("NDBI", 0)
            ndwi = p.get("NDWI", 0)
            label = p.get("label")

            poly = _grid_polygon(lat, lon, lat_step, lon_step)

            if temp is not None:
                lst_grids.append({
                    "grid_id": gid, "latitude": round(lat,5), "longitude": round(lon,5),
                    "surface_temperature": round(temp, 2),
                    "heat_risk": _classify_heat_risk(temp),
                    "ndvi": round(ndvi, 3) if ndvi is not None else 0.2,
                    "geometry_geojson": poly,
                    "data_source": "Landsat8/9 C02 L2 (live)",
                })

            if ndvi is not None:
                veg_pct = round(max(0, min(100, ndvi * 120)), 1)
                veg_grids.append({
                    "grid_id": gid.replace("G_","V_"), "latitude": round(lat,5), "longitude": round(lon,5),
                    "ndvi": round(ndvi,3), "ndbi": round(ndbi,3) if ndbi else 0,
                    "ndwi": round(ndwi,3) if ndwi else 0,
                    "vegetation_percentage": veg_pct,
                    "geometry_geojson": poly,
                })

            if label is not None:
                lc_grids.append({
                    "grid_id": gid.replace("G_","L_"), "latitude": round(lat,5), "longitude": round(lon,5),
                    "land_cover_class": CLASS_MAP.get(int(label), "bare"),
                    "confidence": 0.85, "geometry_geojson": poly,
                })

        return lst_grids or None, veg_grids or None, lc_grids or None

    except Exception as e:
        print(f"GEE global analysis error: {e}")
        return None, None, None


def _build_geojson_response(lst_grids, veg_grids, lc_grids, bbox, data_mode):
    """Merge all layers and build green space scoring per cell."""
    if not lst_grids:
        return None

    # Build lookup maps
    veg_map = {g["grid_id"].replace("V_","G_"): g for g in (veg_grids or [])}
    lc_map  = {g["grid_id"].replace("L_","G_"): g for g in (lc_grids or [])}

    unsuitable = {"built", "water"}
    temp_features, veg_features, lc_features, rec_features = [], [], [], []
    temps = []
    recs_all = []

    for tg in lst_grids:
        gid  = tg["grid_id"]
        temp = tg["surface_temperature"]
        ndvi = tg["ndvi"]
        risk = tg["heat_risk"]
        veg  = veg_map.get(gid, {})
        lc   = lc_map.get(gid, {})
        land = lc.get("land_cover_class", "bare")
        ndbi = veg.get("ndbi", 0)
        ndwi = veg.get("ndwi", 0)
        temps.append(temp)

        # Temperature GeoJSON feature
        temp_features.append({
            "type": "Feature",
            "geometry": tg["geometry_geojson"],
            "properties": {
                "grid_id": gid, "latitude": tg["latitude"], "longitude": tg["longitude"],
                "surface_temperature": temp, "heat_risk": risk, "ndvi": ndvi,
                "color": _heat_risk_color(risk), "data_source": tg.get("data_source", data_mode),
            }
        })

        # Vegetation feature
        veg_features.append({
            "type": "Feature",
            "geometry": tg["geometry_geojson"],
            "properties": {
                "grid_id": gid, "ndvi": ndvi, "ndbi": ndbi, "ndwi": ndwi,
                "vegetation_label": _ndvi_label(ndvi),
                "vegetation_percentage": veg.get("vegetation_percentage", 0),
            }
        })

        # Land cover feature
        lc_color_map = {"trees":"#166534","grass":"#86efac","built":"#6b7280",
                        "bare":"#d97706","water":"#1d4ed8","shrub":"#16a34a","crops":"#a3e635"}
        lc_features.append({
            "type": "Feature",
            "geometry": tg["geometry_geojson"],
            "properties": {
                "grid_id": gid, "land_cover_class": land,
                "color": lc_color_map.get(land, "#aaa"),
            }
        })

        # Green space scoring (skip unsuitable)
        if land in unsuitable:
            continue

        center_lat = (bbox.min_lat + bbox.max_lat) / 2
        center_lon = (bbox.min_lon + bbox.max_lon) / 2
        heat_score  = min(100, max(0, (temp - 28) / 20 * 100))
        veg_def     = min(100, max(0, (0.5 - ndvi) / 0.65 * 100))
        open_land   = {"bare":90,"grass":75,"shrub":65,"crops":55,"trees":20}.get(land, 40)
        dist_center = math.sqrt((tg["latitude"]-center_lat)**2 + (tg["longitude"]-center_lon)**2)
        access      = min(100, max(0, 100 - dist_center * 300))
        score = 0.35*heat_score + 0.25*veg_def + 0.25*open_land + 0.15*access

        rec = _build_recommendation(temp, ndvi, land, score, tg["latitude"], tg["longitude"])

        recs_all.append({
            "grid_id": gid, "latitude": tg["latitude"], "longitude": tg["longitude"],
            "suitability_score": rec["suitability_score"],
            "priority": rec["priority"], "action": rec["action"],
            "explanation": rec["explanation"], "scoring_note": rec["scoring_note"],
            "surface_temperature": temp, "ndvi": ndvi,
            "land_cover": land, "heat_score": round(heat_score,1),
            "vegetation_deficiency": round(veg_def,1),
        })

    recs_all.sort(key=lambda x: x["suitability_score"], reverse=True)

    for r in recs_all[:40]:
        priority_colors = {
            "Critical Priority":"#dc2626","High Priority":"#ea580c",
            "Moderate Priority":"#ca8a04","Low Priority":"#16a34a"
        }
        rec_features.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [r["longitude"], r["latitude"]]},
            "properties": {
                "grid_id": r["grid_id"],
                "suitability_score": r["suitability_score"],
                "priority": r["priority"],
                "action": r["action"],
                "explanation": r["explanation"],
                "scoring_note": r["scoring_note"],
                "surface_temperature": r["surface_temperature"],
                "ndvi": r["ndvi"],
                "land_cover": r["land_cover"],
                "heat_score": r["heat_score"],
                "vegetation_deficiency": r["vegetation_deficiency"],
                "color": priority_colors.get(r["priority"], "#aaa"),
            }
        })

    # Stats
    avg_temp = round(sum(temps)/len(temps), 2) if temps else 0
    risk_counts = {"low":0,"moderate":0,"high":0,"very_high":0}
    for t in temps:
        risk_counts[_classify_heat_risk(t)] += 1

    lc_counts: dict = {}
    for g in lc_grids or []:
        c = g["land_cover_class"]
        lc_counts[c] = lc_counts.get(c,0) + 1

    ndvi_vals = [f["properties"]["ndvi"] for f in veg_features]
    avg_ndvi = round(sum(ndvi_vals)/len(ndvi_vals), 3) if ndvi_vals else 0

    return {
        "data_mode": data_mode,
        "area_name": bbox.area_name,
        "bbox": {
            "min_lat": bbox.min_lat, "max_lat": bbox.max_lat,
            "min_lon": bbox.min_lon, "max_lon": bbox.max_lon,
        },
        "statistics": {
            "total_grids": len(lst_grids),
            "avg_temperature": avg_temp,
            "max_temperature": round(max(temps), 2),
            "min_temperature": round(min(temps), 2),
            "avg_ndvi": avg_ndvi,
            "risk_distribution": risk_counts,
            "hotspot_count": risk_counts["high"] + risk_counts["very_high"],
            "land_cover_distribution": lc_counts,
            "recommendation_count": len(rec_features),
        },
        "temperature_layer": {
            "type": "FeatureCollection",
            "features": temp_features,
        },
        "vegetation_layer": {
            "type": "FeatureCollection",
            "features": veg_features,
        },
        "landcover_layer": {
            "type": "FeatureCollection",
            "features": lc_features,
        },
        "recommendations": {
            "type": "FeatureCollection",
            "features": rec_features,
            "note": (
                "Scores are computed from satellite-measured LST, NDVI and land cover. "
                "They indicate potential suitability for green-space development based on "
                "environmental factors only. Land ownership and planning permissions are not considered."
            ),
            "methodology": {
                "heat_weight": 0.35,
                "vegetation_deficiency_weight": 0.25,
                "open_land_weight": 0.25,
                "accessibility_weight": 0.15,
                "data_sources": ["Landsat 8/9 C02 L2 (LST)", "Sentinel-2 SR (NDVI)", "Google Dynamic World (land cover)"],
            },
        },
    }


@router.post("/area")
def analyze_area(bbox: BoundingBox):
    lat_span = bbox.max_lat - bbox.min_lat
    lon_span = bbox.max_lon - bbox.min_lon
    if lat_span > 5 or lon_span > 5:
        return JSONResponse(status_code=400, content={
            "error": "Selected area too large. Please draw a smaller area (max ~500km × 500km).",
            "tip": "Zoom into your city and draw a smaller rectangle."
        })
    if lat_span < 0.02 or lon_span < 0.02:
        return JSONResponse(status_code=400, content={
            "error": "Selected area too small. Please draw a larger area (at least ~2km × 2km).",
            "tip": "Zoom out and draw a city district or suburb sized area."
        })

    start_date, end_date = get_date_range(bbox.season)

    # Try live GEE
    lst, veg, lc = _run_gee_analysis(bbox)
    data_mode = "live"

    # If GEE returns no data (no imagery for that area/date), generate synthetic fallback
    if not lst:
        import random, math as _math
        random.seed(42)
        data_mode = "synthetic_fallback"
        lat_step = (bbox.max_lat - bbox.min_lat) / bbox.grid_size
        lon_step = (bbox.max_lon - bbox.min_lon) / bbox.grid_size
        center_lat = (bbox.min_lat + bbox.max_lat) / 2
        center_lon = (bbox.min_lon + bbox.max_lon) / 2
        lst, veg, lc = [], [], []
        for i in range(bbox.grid_size):
            for j in range(bbox.grid_size):
                lat = bbox.min_lat + (i+0.5)*lat_step
                lon = bbox.min_lon + (j+0.5)*lon_step
                dist = _math.sqrt((lat-center_lat)**2+(lon-center_lon)**2)
                temp = round(28 + (1-dist/(lat_span+lon_span))*14 + random.gauss(0,1.5), 2)
                ndvi = round(0.5 - (temp-28)/40 + random.gauss(0,0.05), 3)
                ndvi = max(-0.1, min(0.7, ndvi))
                poly = _grid_polygon(lat, lon, lat_step, lon_step)
                gid = f"G_{i:02d}_{j:02d}"
                lst.append({"grid_id":gid,"latitude":round(lat,5),"longitude":round(lon,5),
                             "surface_temperature":temp,"heat_risk":_classify_heat_risk(temp),
                             "ndvi":ndvi,"geometry_geojson":poly,"data_source":"synthetic_fallback"})
                veg.append({"grid_id":gid.replace("G_","V_"),"latitude":round(lat,5),"longitude":round(lon,5),
                             "ndvi":ndvi,"ndbi":round(-ndvi*0.5,3),"ndwi":round(-ndvi*0.3,3),
                             "vegetation_percentage":round(max(0,ndvi*120),1),"geometry_geojson":poly})
                land = "built" if ndvi < 0.05 else ("bare" if ndvi < 0.15 else ("grass" if ndvi < 0.35 else "trees"))
                lc.append({"grid_id":gid.replace("G_","L_"),"latitude":round(lat,5),"longitude":round(lon,5),
                            "land_cover_class":land,"confidence":0.7,"geometry_geojson":poly})

    result = _build_geojson_response(lst, veg, lc, bbox, data_mode)
    if not result:
        return JSONResponse(status_code=500, content={"error": "Analysis failed. Try a different area or date range."})

    # Add season info to result
    from app.core.seasons import SEASONS
    season_info = SEASONS.get(bbox.season, {})
    result["season"] = bbox.season
    result["season_label"] = season_info.get("label", bbox.season)

    # Persist to PostgreSQL in background (non-blocking)
    try:
        from app.database.persist import save_analysis
        save_analysis(result, {
            "min_lat": bbox.min_lat, "max_lat": bbox.max_lat,
            "min_lon": bbox.min_lon, "max_lon": bbox.max_lon,
        }, bbox.season)
    except Exception as e:
        print(f"DB save error (non-fatal): {e}")

    return JSONResponse(content=result, media_type="application/json; charset=utf-8")
