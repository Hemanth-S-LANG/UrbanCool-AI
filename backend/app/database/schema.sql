-- UrbanHeat AI Database Schema
-- PostgreSQL 18 (PostGIS optional - geometry stored as JSONB)

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS study_areas (
    id SERIAL PRIMARY KEY,
    city_name VARCHAR(255) NOT NULL,
    state VARCHAR(255),
    country VARCHAR(255) DEFAULT 'India',
    center_lat DOUBLE PRECISION,
    center_lon DOUBLE PRECISION,
    boundary_geojson JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS satellite_analyses (
    id SERIAL PRIMARY KEY,
    study_area_id INTEGER REFERENCES study_areas(id),
    acquisition_date DATE NOT NULL,
    satellite_source VARCHAR(50) NOT NULL,
    cloud_percentage DOUBLE PRECISION DEFAULT 0,
    status VARCHAR(50) DEFAULT 'pending',
    data_mode VARCHAR(20) DEFAULT 'sample',
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS temperature_grids (
    id SERIAL PRIMARY KEY,
    analysis_id INTEGER REFERENCES satellite_analyses(id),
    grid_id VARCHAR(50),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    surface_temperature DOUBLE PRECISION,
    heat_risk VARCHAR(20),
    geometry_geojson JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vegetation_analysis (
    id SERIAL PRIMARY KEY,
    analysis_id INTEGER REFERENCES satellite_analyses(id),
    grid_id VARCHAR(50),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    ndvi DOUBLE PRECISION,
    ndbi DOUBLE PRECISION,
    ndwi DOUBLE PRECISION,
    vegetation_percentage DOUBLE PRECISION,
    geometry_geojson JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS land_cover (
    id SERIAL PRIMARY KEY,
    analysis_id INTEGER REFERENCES satellite_analyses(id),
    grid_id VARCHAR(50),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    land_cover_class VARCHAR(50),
    confidence DOUBLE PRECISION,
    geometry_geojson JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS green_recommendations (
    id SERIAL PRIMARY KEY,
    analysis_id INTEGER REFERENCES satellite_analyses(id),
    grid_id VARCHAR(50),
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    suitability_score DOUBLE PRECISION,
    priority_level VARCHAR(20),
    heat_score DOUBLE PRECISION,
    vegetation_deficiency DOUBLE PRECISION,
    open_land_score DOUBLE PRECISION,
    accessibility_score DOUBLE PRECISION,
    recommendation TEXT,
    explanation TEXT,
    geometry_geojson JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analysis_history (
    id SERIAL PRIMARY KEY,
    analysis_id INTEGER REFERENCES satellite_analyses(id),
    metric_name VARCHAR(100),
    metric_value DOUBLE PRECISION,
    recorded_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_temp_grids_analysis ON temperature_grids(analysis_id);
CREATE INDEX IF NOT EXISTS idx_veg_analysis_analysis ON vegetation_analysis(analysis_id);
CREATE INDEX IF NOT EXISTS idx_land_cover_analysis ON land_cover(analysis_id);
CREATE INDEX IF NOT EXISTS idx_green_rec_analysis ON green_recommendations(analysis_id);
CREATE INDEX IF NOT EXISTS idx_sat_analyses_area ON satellite_analyses(study_area_id);
CREATE INDEX IF NOT EXISTS idx_analysis_history_analysis ON analysis_history(analysis_id);

-- Seed Bengaluru study area
INSERT INTO study_areas (city_name, state, country, center_lat, center_lon, boundary_geojson)
VALUES (
    'Bengaluru',
    'Karnataka',
    'India',
    12.9716,
    77.5946,
    '{"type": "Polygon", "coordinates": [[[77.4601, 12.8340], [77.7823, 12.8340], [77.7823, 13.1390], [77.4601, 13.1390], [77.4601, 12.8340]]]}'::jsonb
) ON CONFLICT DO NOTHING;
