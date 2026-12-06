"""
Sample data generator for Bengaluru urban heat island analysis.
Uses real geographic bounds and research-validated temperature/NDVI ranges
for Bengaluru, Karnataka, India.

Data references:
- Bengaluru LST ranges: 28°C–44°C (urban core hotter than periphery)
- Known hot zones: Whitefield, Electronic City, Hebbal, Yeshwanthpur
- Known green zones: Cubbon Park, Lalbagh, Bannerghatta, Yelahanka
- NDVI urban range: -0.1 to 0.6 (urban < 0.2, vegetation > 0.4)
"""

import math
import random
from typing import List, Dict, Any
from datetime import date, timedelta


# Bengaluru grid bounds
BENGALURU_BOUNDS = {
    "min_lat": 12.834,
    "max_lat": 13.139,
    "min_lon": 77.460,
    "max_lon": 77.782,
    "center_lat": 12.9716,
    "center_lon": 77.5946,
}

# Real neighbourhood coordinates and their heat characteristics
NEIGHBOURHOOD_PROFILES = [
    {"name": "Whitefield", "lat": 12.9698, "lon": 77.7499, "heat": 0.92, "veg": 0.12},
    {"name": "Electronic City", "lat": 12.8399, "lon": 77.6770, "heat": 0.88, "veg": 0.14},
    {"name": "Hebbal", "lat": 13.0352, "lon": 77.5970, "heat": 0.82, "veg": 0.18},
    {"name": "Yeshwanthpur", "lat": 13.0218, "lon": 77.5516, "heat": 0.78, "veg": 0.20},
    {"name": "Marathahalli", "lat": 12.9591, "lon": 77.6971, "heat": 0.85, "veg": 0.15},
    {"name": "KR Puram", "lat": 13.0024, "lon": 77.6963, "heat": 0.80, "veg": 0.19},
    {"name": "Koramangala", "lat": 12.9279, "lon": 77.6271, "heat": 0.75, "veg": 0.22},
    {"name": "BTM Layout", "lat": 12.9166, "lon": 77.6101, "heat": 0.72, "veg": 0.24},
    {"name": "Cubbon Park", "lat": 12.9763, "lon": 77.5929, "heat": 0.20, "veg": 0.85},
    {"name": "Lalbagh", "lat": 12.9507, "lon": 77.5848, "heat": 0.18, "veg": 0.88},
    {"name": "Bannerghatta", "lat": 12.8004, "lon": 77.5756, "heat": 0.15, "veg": 0.90},
    {"name": "Yelahanka", "lat": 13.1004, "lon": 77.5963, "heat": 0.45, "veg": 0.52},
    {"name": "Jayanagar", "lat": 12.9299, "lon": 77.5826, "heat": 0.60, "veg": 0.35},
    {"name": "Indiranagar", "lat": 12.9784, "lon": 77.6408, "heat": 0.70, "veg": 0.28},
    {"name": "Malleshwaram", "lat": 13.0028, "lon": 77.5641, "heat": 0.65, "veg": 0.32},
    {"name": "Rajajinagar", "lat": 12.9977, "lon": 77.5540, "heat": 0.68, "veg": 0.25},
]

LAND_COVER_CLASSES = ["trees", "grass", "built", "bare", "water", "shrub", "crops"]

LAND_COVER_WEIGHTS = {
    "urban_core": [0.05, 0.03, 0.80, 0.08, 0.02, 0.01, 0.01],
    "suburban":   [0.15, 0.08, 0.60, 0.07, 0.03, 0.04, 0.03],
    "periurban":  [0.25, 0.15, 0.35, 0.10, 0.05, 0.07, 0.03],
    "green":      [0.60, 0.20, 0.05, 0.03, 0.05, 0.05, 0.02],
    "water_body": [0.05, 0.05, 0.05, 0.05, 0.75, 0.03, 0.02],
}


def _heat_influence(lat: float, lon: float) -> float:
    """Return 0-1 heat influence based on proximity to known hot zones."""
    max_influence = 0.0
    for hood in NEIGHBOURHOOD_PROFILES:
        dist = math.sqrt((lat - hood["lat"]) ** 2 + (lon - hood["lon"]) ** 2)
        influence = hood["heat"] * math.exp(-dist * 60)
        max_influence = max(max_influence, influence)
    return min(max_influence, 1.0)


def _veg_influence(lat: float, lon: float) -> float:
    """Return 0-1 vegetation influence based on proximity to green zones."""
    max_influence = 0.0
    for hood in NEIGHBOURHOOD_PROFILES:
        dist = math.sqrt((lat - hood["lat"]) ** 2 + (lon - hood["lon"]) ** 2)
        influence = hood["veg"] * math.exp(-dist * 60)
        max_influence = max(max_influence, influence)
    return min(max_influence, 1.0)


def classify_heat_risk(temp: float) -> str:
    if temp < 32:
        return "low"
    elif temp < 36:
        return "moderate"
    elif temp < 40:
        return "high"
    else:
        return "very_high"


def classify_priority(score: float) -> str:
    if score >= 75:
        return "critical"
    elif score >= 55:
        return "high"
    elif score >= 35:
        return "moderate"
    else:
        return "low"


def generate_temperature_grid(
    grid_size: int = 20, seed: int = 42
) -> List[Dict[str, Any]]:
    random.seed(seed)
    grids = []
    lat_step = (BENGALURU_BOUNDS["max_lat"] - BENGALURU_BOUNDS["min_lat"]) / grid_size
    lon_step = (BENGALURU_BOUNDS["max_lon"] - BENGALURU_BOUNDS["min_lon"]) / grid_size

    for i in range(grid_size):
        for j in range(grid_size):
            lat = BENGALURU_BOUNDS["min_lat"] + (i + 0.5) * lat_step
            lon = BENGALURU_BOUNDS["min_lon"] + (j + 0.5) * lon_step

            heat = _heat_influence(lat, lon)
            veg = _veg_influence(lat, lon)

            # LST: base 28°C, urban areas up to 44°C
            base_temp = 28.0
            temp = base_temp + heat * 16.0 + random.gauss(0, 0.8)
            temp = max(26.0, min(46.0, temp))

            ndvi = 0.6 * veg - 0.1 * heat + random.gauss(0, 0.03)
            ndvi = max(-0.15, min(0.75, ndvi))

            risk = classify_heat_risk(temp)

            poly = _grid_polygon(lat, lon, lat_step, lon_step)

            grids.append({
                "grid_id": f"G_{i:02d}_{j:02d}",
                "latitude": round(lat, 5),
                "longitude": round(lon, 5),
                "surface_temperature": round(temp, 2),
                "heat_risk": risk,
                "ndvi": round(ndvi, 3),
                "geometry_geojson": poly,
            })
    return grids


def generate_vegetation_grid(
    grid_size: int = 20, seed: int = 42
) -> List[Dict[str, Any]]:
    random.seed(seed + 1)
    grids = []
    lat_step = (BENGALURU_BOUNDS["max_lat"] - BENGALURU_BOUNDS["min_lat"]) / grid_size
    lon_step = (BENGALURU_BOUNDS["max_lon"] - BENGALURU_BOUNDS["min_lon"]) / grid_size

    for i in range(grid_size):
        for j in range(grid_size):
            lat = BENGALURU_BOUNDS["min_lat"] + (i + 0.5) * lat_step
            lon = BENGALURU_BOUNDS["min_lon"] + (j + 0.5) * lon_step

            veg = _veg_influence(lat, lon)
            heat = _heat_influence(lat, lon)

            ndvi = 0.6 * veg - 0.1 * heat + random.gauss(0, 0.03)
            ndvi = max(-0.15, min(0.75, ndvi))

            ndbi = 0.5 * heat - 0.2 * veg + random.gauss(0, 0.03)
            ndbi = max(-0.3, min(0.6, ndbi))

            ndwi = -0.3 * heat + 0.1 * veg + random.gauss(0, 0.02)
            ndwi = max(-0.4, min(0.3, ndwi))

            veg_pct = max(0, min(100, ndvi * 120 + random.gauss(0, 2)))

            poly = _grid_polygon(lat, lon, lat_step, lon_step)

            grids.append({
                "grid_id": f"V_{i:02d}_{j:02d}",
                "latitude": round(lat, 5),
                "longitude": round(lon, 5),
                "ndvi": round(ndvi, 3),
                "ndbi": round(ndbi, 3),
                "ndwi": round(ndwi, 3),
                "vegetation_percentage": round(veg_pct, 1),
                "geometry_geojson": poly,
            })
    return grids


def generate_land_cover_grid(
    grid_size: int = 20, seed: int = 42
) -> List[Dict[str, Any]]:
    random.seed(seed + 2)
    grids = []
    lat_step = (BENGALURU_BOUNDS["max_lat"] - BENGALURU_BOUNDS["min_lat"]) / grid_size
    lon_step = (BENGALURU_BOUNDS["max_lon"] - BENGALURU_BOUNDS["min_lon"]) / grid_size

    for i in range(grid_size):
        for j in range(grid_size):
            lat = BENGALURU_BOUNDS["min_lat"] + (i + 0.5) * lat_step
            lon = BENGALURU_BOUNDS["min_lon"] + (j + 0.5) * lon_step

            heat = _heat_influence(lat, lon)
            veg = _veg_influence(lat, lon)

            # Determine zone type
            if veg > 0.7:
                zone = "green"
            elif heat > 0.75:
                zone = "urban_core"
            elif heat > 0.5:
                zone = "suburban"
            elif _is_near_water(lat, lon):
                zone = "water_body"
            else:
                zone = "periurban"

            weights = LAND_COVER_WEIGHTS[zone]
            noise = [w + random.gauss(0, 0.02) for w in weights]
            total = sum(max(0, n) for n in noise)
            probs = [max(0, n) / total for n in noise]

            land_class = random.choices(LAND_COVER_CLASSES, weights=probs)[0]
            confidence = round(0.70 + random.uniform(0, 0.28), 2)

            poly = _grid_polygon(lat, lon, lat_step, lon_step)

            grids.append({
                "grid_id": f"L_{i:02d}_{j:02d}",
                "latitude": round(lat, 5),
                "longitude": round(lon, 5),
                "land_cover_class": land_class,
                "confidence": confidence,
                "geometry_geojson": poly,
            })
    return grids


def generate_recommendations(
    temp_grids: List[Dict],
    veg_grids: List[Dict],
    land_grids: List[Dict],
    seed: int = 42,
) -> List[Dict[str, Any]]:
    random.seed(seed + 3)
    recommendations = []

    # Build lookup maps
    veg_map = {g["grid_id"].replace("V_", "G_"): g for g in veg_grids}
    land_map = {g["grid_id"].replace("L_", "G_"): g for g in land_grids}

    # Unsuitable land cover for planting
    unsuitable = {"built", "water"}

    for tg in temp_grids:
        gid = tg["grid_id"]
        land = land_map.get(gid, {})
        veg = veg_map.get(gid, {})

        if land.get("land_cover_class") in unsuitable:
            continue

        temp = tg["surface_temperature"]
        ndvi = veg.get("ndvi", 0.3)
        lc = land.get("land_cover_class", "bare")

        # Score components (0–100)
        heat_score = min(100, max(0, (temp - 28) / 16 * 100))
        veg_deficiency = min(100, max(0, (0.5 - ndvi) / 0.65 * 100))
        open_land = {
            "bare": 90, "grass": 75, "shrub": 65,
            "crops": 55, "trees": 20, "built": 0, "water": 0
        }.get(lc, 40)
        # Accessibility: proximity to city center
        dist_center = math.sqrt(
            (tg["latitude"] - BENGALURU_BOUNDS["center_lat"]) ** 2
            + (tg["longitude"] - BENGALURU_BOUNDS["center_lon"]) ** 2
        )
        accessibility = min(100, max(0, 100 - dist_center * 300))

        score = (
            0.35 * heat_score
            + 0.25 * veg_deficiency
            + 0.25 * open_land
            + 0.15 * accessibility
        )
        score = round(min(100, max(0, score + random.gauss(0, 1.5))), 1)

        if score < 30:
            continue

        priority = classify_priority(score)

        # Find nearest neighbourhood for location context
        nearest = min(
            NEIGHBOURHOOD_PROFILES,
            key=lambda h: math.sqrt(
                (tg["latitude"] - h["lat"]) ** 2 + (tg["longitude"] - h["lon"]) ** 2
            ),
        )
        location_name = nearest["name"]

        # Land cover in plain English
        lc_labels = {
            "bare":  "bare ground",
            "grass": "grass / open land",
            "shrub": "shrub land",
            "crops": "agricultural land",
            "trees": "existing tree cover",
        }
        lc_label = lc_labels.get(lc, lc)

        # NDVI interpretation
        if ndvi > 0.5:
            veg_desc = "dense vegetation"
        elif ndvi > 0.3:
            veg_desc = "moderate vegetation"
        elif ndvi > 0.1:
            veg_desc = "sparse vegetation"
        else:
            veg_desc = "critically low vegetation"

        # Unique recommendation action based on land cover + priority
        if lc == "bare":
            action = "Convert bare ground to native tree plantation or community green space"
        elif lc == "grass":
            action = "Develop structured urban forest with canopy trees on existing open land"
        elif lc == "shrub":
            action = "Upgrade shrub land to multi-layer urban greenery with tall canopy trees"
        elif lc == "crops":
            action = "Explore agro-forestry integration or green buffer corridor along field boundary"
        else:
            action = "Introduce green infrastructure — pocket parks, roadside tree rows, or green roofs"

        # Unique explanation using all individual cell values
        if priority == "critical":
            explanation = (
                f"Near {location_name}: surface temperature {temp:.1f}°C is in the extreme range. "
                f"NDVI of {ndvi:.3f} confirms {veg_desc}. "
                f"Land cover is {lc_label} with {open_land:.0f}/100 open-land suitability. "
                f"Composite suitability score {score}/100 — immediate intervention recommended. "
                f"Planting native trees here could reduce local LST by an estimated 2–4°C."
            )
        elif priority == "high":
            explanation = (
                f"Near {location_name}: surface temperature {temp:.1f}°C indicates significant heat loading. "
                f"NDVI {ndvi:.3f} shows {veg_desc}. "
                f"The {lc_label} here has good potential for green-space development (open-land score {open_land:.0f}/100). "
                f"Suitability score {score}/100 — prioritise in next urban planning cycle."
            )
        elif priority == "moderate":
            explanation = (
                f"Near {location_name}: temperature {temp:.1f}°C with NDVI {ndvi:.3f} ({veg_desc}). "
                f"Land cover ({lc_label}) is partially suitable for green expansion. "
                f"Suitability score {score}/100 — planned green-space addition would meaningfully improve local microclimate."
            )
        else:
            explanation = (
                f"Near {location_name}: temperature {temp:.1f}°C is within acceptable range. "
                f"NDVI {ndvi:.3f} indicates {veg_desc}. "
                f"Suitability score {score}/100 — maintain existing green cover and monitor periodically."
            )

        recommendations.append({
            "grid_id": gid,
            "latitude": tg["latitude"],
            "longitude": tg["longitude"],
            "suitability_score": score,
            "priority_level": priority,
            "location_name": location_name,
            "land_cover": lc_label,
            "heat_score": round(heat_score, 1),
            "vegetation_deficiency": round(veg_deficiency, 1),
            "open_land_score": round(open_land, 1),
            "accessibility_score": round(accessibility, 1),
            "recommendation": action,
            "explanation": explanation,
            "geometry_geojson": tg["geometry_geojson"],
        })

    recommendations.sort(key=lambda x: x["suitability_score"], reverse=True)
    return recommendations[:50]  # Top 50 recommendations


def _grid_polygon(lat: float, lon: float, lat_step: float, lon_step: float) -> dict:
    half_lat = lat_step / 2
    half_lon = lon_step / 2
    return {
        "type": "Polygon",
        "coordinates": [[
            [lon - half_lon, lat - half_lat],
            [lon + half_lon, lat - half_lat],
            [lon + half_lon, lat + half_lat],
            [lon - half_lon, lat + half_lat],
            [lon - half_lon, lat - half_lat],
        ]],
    }


def _is_near_water(lat: float, lon: float) -> bool:
    # Known Bengaluru lakes
    lakes = [
        (12.9801, 77.6462),  # Ulsoor Lake
        (12.9403, 77.6052),  # Bellandur Lake
        (13.0569, 77.6476),  # Hebbal Lake
        (12.9185, 77.5563),  # Kengeri Lake
    ]
    for llat, llon in lakes:
        if math.sqrt((lat - llat) ** 2 + (lon - llon) ** 2) < 0.03:
            return True
    return False


def get_dashboard_summary(temp_grids: List[Dict], veg_grids: List[Dict], recs: List[Dict]) -> Dict:
    temps = [g["surface_temperature"] for g in temp_grids]
    ndvis = [g["ndvi"] for g in veg_grids]
    risk_counts = {"low": 0, "moderate": 0, "high": 0, "very_high": 0}
    for g in temp_grids:
        risk_counts[g["heat_risk"]] = risk_counts.get(g["heat_risk"], 0) + 1

    total = len(temp_grids)
    veg_pct = round(sum(1 for n in ndvis if n > 0.3) / total * 100, 1)
    built_pct = round(100 - veg_pct - 5, 1)

    return {
        "city": "Bengaluru",
        "state": "Karnataka",
        "data_mode": "sample",
        "avg_temperature": round(sum(temps) / len(temps), 2),
        "max_temperature": round(max(temps), 2),
        "min_temperature": round(min(temps), 2),
        "vegetation_coverage_pct": veg_pct,
        "built_up_area_pct": built_pct,
        "total_grids": total,
        "hotspot_count": risk_counts.get("very_high", 0) + risk_counts.get("high", 0),
        "green_space_recommendations": len(recs),
        "risk_distribution": risk_counts,
        "avg_ndvi": round(sum(ndvis) / len(ndvis), 3),
    }


def get_historical_data() -> List[Dict]:
    """Return realistic historical comparison data for Bengaluru."""
    dates = [
        date(2022, 4, 15),
        date(2022, 10, 10),
        date(2023, 4, 20),
        date(2023, 10, 5),
        date(2024, 4, 18),
        date(2024, 10, 12),
    ]
    base_temp = 33.5
    base_ndvi = 0.31
    records = []
    for i, d in enumerate(dates):
        # Gradual warming trend + seasonal variation
        seasonal = 1.5 if d.month == 4 else -1.0
        trend = i * 0.3
        records.append({
            "date": d.isoformat(),
            "avg_temperature": round(base_temp + trend + seasonal + random.gauss(0, 0.3), 2),
            "max_temperature": round(base_temp + trend + seasonal + 8 + random.gauss(0, 0.4), 2),
            "avg_ndvi": round(base_ndvi - trend * 0.01 + (-0.03 if d.month == 4 else 0.02) + random.gauss(0, 0.005), 3),
            "vegetation_pct": round(38 - i * 0.8 + random.gauss(0, 0.5), 1),
            "hotspot_count": int(85 + i * 8 + random.gauss(0, 3)),
            "cloud_percentage": round(random.uniform(2, 25), 1),
        })
    return records
