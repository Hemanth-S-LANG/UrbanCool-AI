# UrbanHeat AI 🌡️🌿

**Urban Heat Island Detection & Green Space Suitability Platform**

> Addresses UN SDG 13 — Climate Action · SDG 11 — Sustainable Cities and Communities

---

## What it does

UrbanHeat AI is a full-stack geospatial intelligence platform that:

- Lets you **draw any area on Earth** (rectangle) and run instant satellite analysis on it
- Detects **Urban Heat Island zones** using real Land Surface Temperature from Landsat 8/9
- Analyses **vegetation coverage** using NDVI, NDBI, NDWI from Sentinel-2
- Classifies **land cover** (trees, grass, built-up, water, bare ground, shrub, crops) using Google Dynamic World
- Scores **green space suitability** using a weighted environmental formula per grid cell
- Shows **historical temperature and vegetation trends** for Bengaluru (2022–2024)
- Displays all results on an **interactive map** with clickable grid cells

---

## Screenshots

| Page | Description |
|------|-------------|
| Overview | City-level KPI cards + heat risk pie chart + land cover bar chart |
| 🌍 Global Analysis | Draw any area anywhere → live satellite analysis |
| Heatmap | Click any grid cell → exact LST, NDVI, risk level |
| Vegetation | NDVI map with green/sparse/built-up zones |
| Land Cover | Google Dynamic World classification map |
| Green Space Score | Per-cell suitability scoring with full explanation |
| Historical Trends | LST and vegetation trend charts 2022–2024 |

---

## Quick Start

### Prerequisites

- Python 3.11
- Node.js 18+
- PostgreSQL 18 (must be installed and running)

### 1. Clone / navigate to project

```powershell
cd "d:\Mini Project 5th sem\UrbanHeat-AI"
```

### 2. Database setup (first time only)

```powershell
# Replace YOUR_PASSWORD with your PostgreSQL password
$env:PGPASSWORD='YOUR_PASSWORD'
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE urbanheat_ai;"
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -d urbanheat_ai -f "backend\app\database\schema.sql"
```

### 3. Backend

```powershell
cd "d:\Mini Project 5th sem\UrbanHeat-AI\backend"

# First time only — create venv and install dependencies
py -3.11 -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt

# Every time — start the server
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 4. Frontend

```powershell
cd "d:\Mini Project 5th sem\UrbanHeat-AI\frontend"

# First time only
npm install

# Every time — start the dev server
npm run dev
```

### 5. Open in browser

| URL | What it is |
|-----|-----------|
| http://localhost:5173 | The app |
| http://localhost:8000/docs | Interactive API documentation |
| http://localhost:8000 | Backend health check |

---

## Project Structure

```
UrbanHeat-AI/
│
├── frontend/                    # React + Vite + TypeScript + Tailwind CSS
│   └── src/
│       ├── pages/
│       │   ├── GlobalAnalysisPage.tsx   # Draw on map → live satellite analysis
│       │   ├── OverviewPage.tsx         # Dashboard KPIs and charts
│       │   ├── HeatmapPage.tsx          # LST heatmap + cell click analysis
│       │   ├── VegetationPage.tsx       # NDVI map
│       │   ├── LandCoverPage.tsx        # Google Dynamic World map
│       │   ├── RecommendationsPage.tsx  # Green space suitability (Bengaluru)
│       │   ├── HistoryPage.tsx          # Historical trend charts
│       │   └── SettingsPage.tsx         # GEE credentials + DB status
│       ├── components/
│       │   ├── Sidebar.tsx
│       │   └── ui/                      # KpiCard, PageHeader, LoadingSpinner, ErrorBanner
│       ├── services/api.ts              # All Axios API calls
│       ├── types/index.ts               # TypeScript interfaces
│       └── utils/colors.ts             # Color mapping helpers
│
├── backend/                     # FastAPI + Python 3.11
│   ├── app/
│   │   ├── main.py                      # FastAPI app + CORS + router registration
│   │   ├── api/
│   │   │   ├── analyze.py               # POST /api/analyze/area — global bbox analysis
│   │   │   ├── dashboard.py             # GET /api/dashboard/summary + gee-status
│   │   │   ├── temperature.py           # GET /api/temperature/heatmap + statistics
│   │   │   ├── vegetation.py            # GET /api/vegetation/ndvi + statistics
│   │   │   ├── landcover.py             # GET /api/landcover/{id}
│   │   │   ├── recommendations.py       # GET /api/recommendations/{id}
│   │   │   ├── history.py               # GET /api/history/{area_id}
│   │   │   ├── areas.py                 # GET /api/areas
│   │   │   └── satellite.py             # POST /api/satellite/analyze
│   │   ├── services/
│   │   │   ├── gee_service.py           # Live GEE: Landsat LST + Sentinel-2 + Dynamic World
│   │   │   └── sample_data.py           # Realistic Bengaluru sample data (fallback)
│   │   ├── core/config.py               # Pydantic settings from .env
│   │   └── database/
│   │       ├── connection.py            # SQLAlchemy engine + session
│   │       └── schema.sql               # PostgreSQL table definitions
│   ├── requirements.txt
│   ├── .env                             # Credentials (never commit this)
│   └── .env.example                     # Template with placeholder values
│
├── data/
│   ├── sample/                          # Reserved for sample GeoTIFF files
│   └── processed/                       # Reserved for processed raster outputs
│
├── docs/
├── .gitignore
└── README.md
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Health check + GEE status |
| GET | `/api/dashboard/summary` | City-level KPI summary |
| GET | `/api/dashboard/gee-status` | GEE connection status |
| GET | `/api/areas` | List of study areas |
| POST | `/api/analyze/area` | **Global bbox analysis** — any area on Earth |
| GET | `/api/temperature/heatmap/{id}` | LST GeoJSON (live or sample) |
| GET | `/api/temperature/statistics/{id}` | Temperature statistics |
| GET | `/api/vegetation/ndvi/{id}` | NDVI GeoJSON |
| GET | `/api/vegetation/statistics/{id}` | Vegetation statistics |
| GET | `/api/landcover/{id}` | Land cover GeoJSON |
| GET | `/api/recommendations/{id}` | Green space suitability GeoJSON |
| GET | `/api/history/{area_id}` | Historical records |

Full interactive docs with request/response schemas: **http://localhost:8000/docs**

### Global Analysis Request Body

```json
POST /api/analyze/area
{
  "min_lat": 12.834,
  "max_lat": 13.139,
  "min_lon": 77.460,
  "max_lon": 77.782,
  "start_date": "2024-03-01",
  "end_date": "2024-05-30",
  "grid_size": 15,
  "area_name": "Bengaluru"
}
```

Accepts any bounding box on Earth. Returns temperature, vegetation, land cover and suitability layers.

---

## Satellite Data Sources

| Source | Dataset | Used for |
|--------|---------|---------|
| Landsat 8/9 | `LANDSAT/LC08/C02/T1_L2` · `LANDSAT/LC09/C02/T1_L2` | Land Surface Temperature |
| Sentinel-2 | `COPERNICUS/S2_SR_HARMONIZED` | NDVI, NDBI, NDWI |
| Google Dynamic World | `GOOGLE/DYNAMICWORLD/V1` | Land cover classification |

### LST Calculation (official NASA scaling)

```
Temperature (Kelvin) = DN × 0.00341802 + 149.0
Temperature (Celsius) = Temperature (Kelvin) − 273.15
```

Band used: `ST_B10` from Landsat Collection 2 Level-2.

### Vegetation Indices

```
NDVI = (B8 − B4) / (B8 + B4)    # Vegetation
NDBI = (B11 − B8) / (B11 + B8)  # Built-up
NDWI = (B3 − B8) / (B3 + B8)    # Water
```

---

## Google Earth Engine Setup

GEE is **already configured** for this project. The service account credentials are in `backend/.env` and `backend/gee-key.json`.

If you need to reconfigure (e.g. on a new machine):

1. Go to https://console.cloud.google.com → IAM & Admin → Service Accounts
2. Download a new JSON key for `urbanheat-ai@smart-axis-516914-v6.iam.gserviceaccount.com`
3. Place it in `backend/gee-key.json`
4. Register the service account at https://signup.earthengine.google.com/#!/service_accounts
5. Update `backend/.env`:

```env
GEE_SERVICE_ACCOUNT=urbanheat-ai@smart-axis-516914-v6.iam.gserviceaccount.com
GEE_KEY_FILE=gee-key.json
DATA_MODE=live
```

The backend automatically falls back to sample data if GEE is unavailable.

---

## Green Space Suitability Scoring

Each grid cell gets a score from 0–100 based on its satellite measurements:

| Factor | Weight | Data Source |
|--------|--------|-------------|
| Heat Score (from LST) | 35% | Landsat 8/9 |
| Vegetation Deficiency (from NDVI) | 25% | Sentinel-2 |
| Open Land Suitability (from land cover class) | 25% | Google Dynamic World |
| Accessibility (proximity to area centre) | 15% | Computed |

**Formula:**
```
Score = 0.35 × Heat + 0.25 × Veg_Deficiency + 0.25 × Open_Land + 0.15 × Accessibility
```

Unsuitable land (built-up, water bodies) is automatically excluded from recommendations.

> ⚠ Scores indicate **environmental potential** only. Land ownership, planning permissions and feasibility are not considered.

---

## Heat Risk Classification

| LST Range | Risk Level | Map Colour |
|-----------|-----------|------------|
| < 32°C | Low | Green |
| 32–36°C | Moderate | Yellow |
| 36–40°C | High | Orange |
| > 40°C | Very High | Red |

---

## Data Mode

The backend has two modes that switch automatically:

| Mode | When | What data |
|------|------|-----------|
| **Live** | GEE credentials present and valid | Real Landsat + Sentinel-2 measurements |
| **Sample** | GEE unavailable or not configured | Realistic Bengaluru values from published UHI research |

The frontend shows a badge indicating which mode is active.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 · Vite · TypeScript · Tailwind CSS |
| Maps | React-Leaflet · Leaflet |
| Charts | Recharts |
| HTTP | Axios |
| Icons | Lucide React |
| Backend | FastAPI · Uvicorn · Python 3.11 |
| Validation | Pydantic v2 |
| Database ORM | SQLAlchemy 2 |
| Database | PostgreSQL 18 |
| Satellite data | Google Earth Engine Python API |
| Satellite sources | Landsat 8/9 · Sentinel-2 · Google Dynamic World |

---

## Important Notes

- **LST ≠ air temperature.** Land Surface Temperature is measured by satellite and reflects the temperature of the ground surface, not the air temperature you experience outdoors. It is typically 5–15°C higher than ambient air temperature in urban areas.
- **Suitability scores are not AI predictions.** They are computed from a weighted environmental formula using real satellite measurements.
- **Google Dynamic World** is the only pretrained ML model used — a CNN trained by Google and WRI on 5 billion Sentinel-2 pixels to classify land cover into 9 classes.
- **Never commit** `backend/.env` or `backend/gee-key.json` to version control. Both are in `.gitignore`.

---

## Environment Variables

`backend/.env` (never commit this file):

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/urbanheat_ai
CORS_ORIGINS=http://localhost:5173
GEE_SERVICE_ACCOUNT=your-service-account@project.iam.gserviceaccount.com
GEE_KEY_FILE=gee-key.json
DATA_MODE=live
```

`frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:8000
```
