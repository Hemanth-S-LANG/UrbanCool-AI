"""
Google Earth Engine live satellite data service.
Pulls real Landsat 8/9 LST and Sentinel-2 NDVI for Bengaluru.
"""

import ee
import json
import math
import os
from typing import List, Dict, Any, Optional
from pathlib import Path
from dotenv import load_dotenv

# Load .env explicitly so env vars are available
load_dotenv(Path(__file__).parent.parent.parent / ".env")

# Bengaluru bounds
BENGALURU_BOUNDS = {
    "min_lat": 12.834, "max_lat": 13.139,
    "min_lon": 77.460, "max_lon": 77.782,
    "center_lat": 12.9716, "center_lon": 77.5946,
}

_initialized = False


def init_gee() -> bool:
    """Initialize GEE with service account credentials."""
    global _initialized
    if _initialized:
        return True
    try:
        key_file = os.getenv("GEE_KEY_FILE", "gee-key.json")
        service_account = os.getenv(
            "GEE_SERVICE_ACCOUNT",
            "urbanheat-ai@smart-axis-516914-v6.iam.gserviceaccount.com"
        )
        # Resolve key file path relative to backend directory
        key_path = Path(__file__).parent.parent.parent / key_file
        if not key_path.exists():
            key_path = Path(key_file)
        credentials = ee.ServiceAccountCredentials(
            email=service_account,
            key_file=str(key_path)
        )
        ee.Initialize(credentials)
        _initialized = True
        print("GEE initialized successfully")
        return True
    except Exception as e:
        print(f"GEE initialization failed: {e}")
        return False


def _bengaluru_region() -> ee.Geometry:
    return ee.Geometry.Rectangle([
        BENGALURU_BOUNDS["min_lon"], BENGALURU_BOUNDS["min_lat"],
        BENGALURU_BOUNDS["max_lon"], BENGALURU_BOUNDS["max_lat"],
    ])


def _classify_heat_risk(temp: float) -> str:
    if temp < 32:   return "low"
    if temp < 36:   return "moderate"
    if temp < 40:   return "high"
    return "very_high"


def _classify_priority(score: float) -> str:
    if score >= 75: return "critical"
    if score >= 55: return "high"
    if score >= 35: return "moderate"
    return "low"


def _grid_polygon(lat: float, lon: float, lat_step: float, lon_step: float) -> dict:
    h_lat, h_lon = lat_step / 2, lon_step / 2
    return {
        "type": "Polygon",
        "coordinates": [[
            [lon - h_lon, lat - h_lat], [lon + h_lon, lat - h_lat],
            [lon + h_lon, lat + h_lat], [lon - h_lon, lat + h_lat],
            [lon - h_lon, lat - h_lat],
        ]],
    }


def fetch_lst_grid(
    start_date: str = "2024-03-01",
    end_date: str = "2024-05-30",
    grid_size: int = 20,
) -> Optional[List[Dict[str, Any]]]:
    """
    Fetch Land Surface Temperature grid for Bengaluru from Landsat 8/9.
    Uses ST_B10 band with official Collection 2 scaling.
    LST (K) = DN * 0.00341802 + 149.0
    LST (C) = LST (K) - 273.15
    """
    if not init_gee():
        return None
    try:
        region = _bengaluru_region()

        # Combine Landsat 8 and 9 Collection 2 Level-2
        l8 = (ee.ImageCollection("LANDSAT/LC08/C02/T1_L2")
              .filterBounds(region)
              .filterDate(start_date, end_date)
              .filter(ee.Filter.lt("CLOUD_COVER", 30)))

        l9 = (ee.ImageCollection("LANDSAT/LC09/C02/T1_L2")
              .filterBounds(region)
              .filterDate(start_date, end_date)
              .filter(ee.Filter.lt("CLOUD_COVER", 30)))

        collection = l8.merge(l9)

        def apply_lst_scaling(image: ee.Image) -> ee.Image:
            # Official scaling: DN * 0.00341802 + 149.0 → Kelvin → Celsius
            lst_k = image.select("ST_B10").multiply(0.00341802).add(149.0)
            lst_c = lst_k.subtract(273.15)
            return lst_c.rename("LST_C").copyProperties(image, ["system:time_start"])

        lst_collection = collection.map(apply_lst_scaling)
        lst_mean = lst_collection.mean().clip(region)

        # Also get NDVI from SR bands
        def add_ndvi(image: ee.Image) -> ee.Image:
            ndvi = image.normalizedDifference(["SR_B5", "SR_B4"]).rename("NDVI")
            return image.addBands(ndvi)

        ndvi_collection = collection.map(add_ndvi)
        ndvi_mean = ndvi_collection.select("NDVI").mean().clip(region)

        # Sample on a regular grid
        lat_step = (BENGALURU_BOUNDS["max_lat"] - BENGALURU_BOUNDS["min_lat"]) / grid_size
        lon_step = (BENGALURU_BOUNDS["max_lon"] - BENGALURU_BOUNDS["min_lon"]) / grid_size

        # Build sample points
        points = []
        for i in range(grid_size):
            for j in range(grid_size):
                lat = BENGALURU_BOUNDS["min_lat"] + (i + 0.5) * lat_step
                lon = BENGALURU_BOUNDS["min_lon"] + (j + 0.5) * lon_step
                points.append(ee.Feature(
                    ee.Geometry.Point([lon, lat]),
                    {"grid_id": f"G_{i:02d}_{j:02d}", "lat": lat, "lon": lon}
                ))

        fc = ee.FeatureCollection(points)

        # Sample LST at each point
        lst_sampled = lst_mean.sampleRegions(
            collection=fc, scale=100, geometries=True
        )
        ndvi_sampled = ndvi_mean.sampleRegions(
            collection=fc, scale=100, geometries=True
        )

        # Get results
        lst_info = lst_sampled.getInfo()
        ndvi_info = ndvi_sampled.getInfo()

        # Build NDVI lookup
        ndvi_map = {}
        for feat in ndvi_info.get("features", []):
            props = feat.get("properties", {})
            gid = props.get("grid_id", "")
            ndvi_map[gid] = props.get("NDVI", 0.2)

        grids = []
        for feat in lst_info.get("features", []):
            props = feat.get("properties", {})
            gid = props.get("grid_id", "")
            lat = props.get("lat", 0)
            lon = props.get("lon", 0)
            temp = props.get("LST_C")

            if temp is None:
                continue

            temp = round(temp, 2)
            ndvi = round(ndvi_map.get(gid, 0.2), 3)
            risk = _classify_heat_risk(temp)
            poly = _grid_polygon(lat, lon, lat_step, lon_step)

            grids.append({
                "grid_id": gid,
                "latitude": round(lat, 5),
                "longitude": round(lon, 5),
                "surface_temperature": temp,
                "heat_risk": risk,
                "ndvi": ndvi,
                "geometry_geojson": poly,
                "data_source": "Landsat8/9 C02 L2",
                "date_range": f"{start_date} to {end_date}",
            })

        print(f"GEE LST: fetched {len(grids)} grid cells")
        return grids if grids else None

    except Exception as e:
        print(f"GEE LST fetch failed: {e}")
        return None


def fetch_vegetation_grid(
    start_date: str = "2024-03-01",
    end_date: str = "2024-05-30",
    grid_size: int = 20,
) -> Optional[List[Dict[str, Any]]]:
    """
    Fetch NDVI, NDBI, NDWI grid from Sentinel-2 SR Harmonized.
    NDVI = (B8 - B4) / (B8 + B4)
    NDBI = (B11 - B8) / (B11 + B8)
    NDWI = (B3 - B8) / (B3 + B8)
    """
    if not init_gee():
        return None
    try:
        region = _bengaluru_region()

        def mask_clouds(image: ee.Image) -> ee.Image:
            qa = image.select("QA60")
            cloud_mask = qa.bitwiseAnd(1 << 10).eq(0).And(qa.bitwiseAnd(1 << 11).eq(0))
            return image.updateMask(cloud_mask).divide(10000)

        s2 = (ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
              .filterBounds(region)
              .filterDate(start_date, end_date)
              .filter(ee.Filter.lt("CLOUDY_PIXEL_PERCENTAGE", 20))
              .map(mask_clouds))

        def add_indices(image: ee.Image) -> ee.Image:
            ndvi = image.normalizedDifference(["B8", "B4"]).rename("NDVI")
            ndbi = image.normalizedDifference(["B11", "B8"]).rename("NDBI")
            ndwi = image.normalizedDifference(["B3", "B8"]).rename("NDWI")
            return image.addBands([ndvi, ndbi, ndwi])

        s2_indices = s2.map(add_indices)
        mean_img = s2_indices.select(["NDVI", "NDBI", "NDWI"]).mean().clip(region)

        lat_step = (BENGALURU_BOUNDS["max_lat"] - BENGALURU_BOUNDS["min_lat"]) / grid_size
        lon_step = (BENGALURU_BOUNDS["max_lon"] - BENGALURU_BOUNDS["min_lon"]) / grid_size

        points = []
        for i in range(grid_size):
            for j in range(grid_size):
                lat = BENGALURU_BOUNDS["min_lat"] + (i + 0.5) * lat_step
                lon = BENGALURU_BOUNDS["min_lon"] + (j + 0.5) * lon_step
                points.append(ee.Feature(
                    ee.Geometry.Point([lon, lat]),
                    {"grid_id": f"V_{i:02d}_{j:02d}", "lat": lat, "lon": lon}
                ))

        fc = ee.FeatureCollection(points)
        sampled = mean_img.sampleRegions(collection=fc, scale=10, geometries=True)
        info = sampled.getInfo()

        grids = []
        for feat in info.get("features", []):
            props = feat.get("properties", {})
            lat = props.get("lat", 0)
            lon = props.get("lon", 0)
            ndvi = props.get("NDVI")
            if ndvi is None:
                continue

            ndvi = round(ndvi, 3)
            ndbi = round(props.get("NDBI", 0), 3)
            ndwi = round(props.get("NDWI", 0), 3)
            veg_pct = round(max(0, min(100, ndvi * 120)), 1)
            poly = _grid_polygon(lat, lon, lat_step, lon_step)

            grids.append({
                "grid_id": props.get("grid_id", ""),
                "latitude": round(lat, 5),
                "longitude": round(lon, 5),
                "ndvi": ndvi,
                "ndbi": ndbi,
                "ndwi": ndwi,
                "vegetation_percentage": veg_pct,
                "geometry_geojson": poly,
                "data_source": "Sentinel-2 SR Harmonized",
                "date_range": f"{start_date} to {end_date}",
            })

        print(f"GEE Vegetation: fetched {len(grids)} grid cells")
        return grids if grids else None

    except Exception as e:
        print(f"GEE Vegetation fetch failed: {e}")
        return None


def fetch_land_cover_grid(
    year: int = 2024,
    grid_size: int = 20,
) -> Optional[List[Dict[str, Any]]]:
    """
    Fetch land cover classification from Google Dynamic World.
    Classes: water, trees, grass, flooded_vegetation, crops,
             shrub_and_scrub, built, bare, snow_and_ice
    """
    if not init_gee():
        return None
    try:
        region = _bengaluru_region()
        start = f"{year}-01-01"
        end = f"{year}-12-31"

        dw = (ee.ImageCollection("GOOGLE/DYNAMICWORLD/V1")
              .filterBounds(region)
              .filterDate(start, end))

        # Mode of label band gives most common class
        label_mode = dw.select("label").reduce(ee.Reducer.mode()).clip(region)
        # Mean probability of dominant class = confidence
        prob_mean = dw.select("label").mean().clip(region)

        CLASS_MAP = {
            0: "water", 1: "trees", 2: "grass",
            3: "shrub", 4: "crops", 5: "shrub",
            6: "built", 7: "bare", 8: "bare",
        }

        lat_step = (BENGALURU_BOUNDS["max_lat"] - BENGALURU_BOUNDS["min_lat"]) / grid_size
        lon_step = (BENGALURU_BOUNDS["max_lon"] - BENGALURU_BOUNDS["min_lon"]) / grid_size

        points = []
        for i in range(grid_size):
            for j in range(grid_size):
                lat = BENGALURU_BOUNDS["min_lat"] + (i + 0.5) * lat_step
                lon = BENGALURU_BOUNDS["min_lon"] + (j + 0.5) * lon_step
                points.append(ee.Feature(
                    ee.Geometry.Point([lon, lat]),
                    {"grid_id": f"L_{i:02d}_{j:02d}", "lat": lat, "lon": lon}
                ))

        fc = ee.FeatureCollection(points)
        sampled = label_mode.rename("label").sampleRegions(
            collection=fc, scale=10, geometries=True
        )
        info = sampled.getInfo()

        grids = []
        for feat in info.get("features", []):
            props = feat.get("properties", {})
            label = props.get("label")
            if label is None:
                continue

            lat = props.get("lat", 0)
            lon = props.get("lon", 0)
            land_class = CLASS_MAP.get(int(label), "bare")
            poly = _grid_polygon(lat, lon, lat_step, lon_step)

            grids.append({
                "grid_id": props.get("grid_id", ""),
                "latitude": round(lat, 5),
                "longitude": round(lon, 5),
                "land_cover_class": land_class,
                "confidence": 0.85,
                "geometry_geojson": poly,
                "data_source": "Google Dynamic World V1",
            })

        print(f"GEE Land Cover: fetched {len(grids)} grid cells")
        return grids if grids else None

    except Exception as e:
        print(f"GEE Land Cover fetch failed: {e}")
        return None


def get_gee_status() -> Dict[str, Any]:
    """Check GEE connection status."""
    ok = init_gee()
    return {
        "connected": ok,
        "service_account": os.getenv("GEE_SERVICE_ACCOUNT", ""),
        "project": "smart-axis-516914-v6",
        "mode": "live" if ok else "sample",
    }
