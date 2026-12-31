# UrbanHeat AI 🌡️🌿

**Urban Heat Island Detection & Green Space Recommendation System**

> UN SDG 13 — Climate Action · SDG 11 — Sustainable Cities and Communities

---

## What it does

UrbanHeat AI uses real satellite imagery to:

- Detect **Urban Heat Island zones** using Land Surface Temperature (LST) from Landsat 8/9
- Analyse **vegetation coverage** using NDVI, NDBI, NDWI from Sentinel-2
- Classify **land cover** (trees, grass, built-up, water, bare, shrub, crops) via Google Dynamic World
- Score **green space suitability** per grid cell using a weighted environmental formula
- Generate **AI-written recommendations** per location via Groq (user's own free key)
- Draw **any area on Earth** and run live satellite analysis on it
- Show **historical trends** for Bengaluru (2022–2024)
- Support **dark and light themes**, fully **mobile responsive**

---

## Quick Start

### Prerequisites
- Python 3.11
- Node.js 18+
- PostgreSQL 18

### 1. Database (first time only)
```powershell
$env:PGPASSWORD='YOUR_PG_PASSWORD'
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -c "CREATE DATABASE urbanheat_ai;"
& "C:\Program Files\PostgreSQL\18\bin\psql.exe" -U postgres -d urbanheat_ai -f "backend\app\database\schema.sql"
```

### 2. Backend
```powershell
cd backend

# First time
py -3.11 -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt

# Every time
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 3. Frontend
```powershell
cd frontend

# First time
npm install

# Every time
npm run dev
```

### 4. Open
| URL | What |
|-----|------|
| http://localhost:5173 | App |
| http://localhost:8000/docs | API docs |

---

## Project Structure

```
UrbanHeat-AI/
├── frontend/src/
│   ├── pages/
│   │   ├── GlobalAnalysisPage.tsx   # Draw area → live satellite analysis + localStorage cache
│   │   ├── OverviewPage.tsx         # Dashboard KPIs and charts
│   │   ├── HeatmapPage.tsx          # LST heatmap, click cell for analysis
│   │   ├── VegetationPage.tsx       # NDVI map
│   │   ├── LandCoverPage.tsx        # Google Dynamic World map
│   │   ├── RecommendationsPage.tsx  # Green space scoring + Groq AI
│   │   ├── HistoryPage.tsx          # Historical trends 2022–2024
│   │   └── SettingsPage.tsx         # About page — how to use, data explained
│   ├── components/
│   │   ├── Sidebar.tsx              # Navigation + hamburger menu (mobile)
│   │   └── ui/                      # KpiCard, PageHeader, LoadingSpinner, ErrorBanner
│   ├── hooks/useTheme.ts            # Dark/light theme toggle, localStorage persist
│   ├── services/api.ts              # All Axios API calls
│   ├── types/index.ts               # TypeScript interfaces
│   ├── utils/
│   │   ├── colors.ts                # Heat risk / NDVI / land cover color helpers
│   │   ├── theme.ts                 # CSS variable style helpers
│   │   └── analysisCache.ts         # localStorage analysis cache (7-day expiry, last 5)
│   └── layouts/MainLayout.tsx       # Responsive layout with mobile drawer
│
├── backend/app/
│   ├── main.py                      # FastAPI app + startup cache warmup
│   ├── api/
│   │   ├── analyze.py               # POST /api/analyze/area — global bbox analysis
│   │   ├── dashboard.py             # GET /api/dashboard/summary (10-min cache)
│   │   ├── temperature.py           # GET /api/temperature/* (10-min cache)
│   │   ├── vegetation.py            # GET /api/vegetation/* (10-min cache)
│   │   ├── landcover.py             # GET /api/landcover/* (10-min cache)
│   │   ├── recommendations.py       # GET /api/recommendations/*
│   │   ├── history.py               # GET /api/history/*
│   │   └── gemini.py                # POST /api/gemini/* — Groq AI (per-user key)
│   ├── services/
│   │   ├── gee_service.py           # Live GEE: Landsat LST + Sentinel-2 + Dynamic World
│   │   ├── gemini_service.py        # Groq AI recommendations (openai/gpt-oss-120b)
│   │   └── sample_data.py           # Bengaluru fallback sample data
│   ├── core/
│   │   ├── config.py                # Pydantic settings
│   │   └── seasons.py               # Season → date range mapping
│   └── database/
│       ├── connection.py            # SQLAlchemy engine
│       └── schema.sql               # Only study_areas table (analysis stored in browser)
│
└── data/
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/` | Health + GEE status |
| GET | `/api/dashboard/summary` | City KPI summary |
| GET | `/api/dashboard/gee-status` | GEE connection status |
| GET | `/api/areas` | Study areas |
| POST | `/api/analyze/area` | **Global bbox analysis — any area on Earth** |
| GET | `/api/analyze/seasons` | Available season options |
| GET | `/api/temperature/heatmap/{id}` | LST GeoJSON |
| GET | `/api/temperature/statistics/{id}` | Temperature stats |
| GET | `/api/vegetation/ndvi/{id}` | NDVI GeoJSON |
| GET | `/api/vegetation/statistics/{id}` | Vegetation stats |
| GET | `/api/landcover/{id}` | Land cover GeoJSON |
| GET | `/api/recommendations/{id}` | Green space scoring GeoJSON |
| GET | `/api/history/{area_id}` | Historical records |
| POST | `/api/gemini/recommend` | Groq AI cell recommendations |
| POST | `/api/gemini/area-summary` | Groq AI area summary |
| POST | `/api/gemini/validate-key` | Validate user's Groq key |

---

## Satellite Data Sources

| Source | Dataset | Used for |
|--------|---------|---------|
| Landsat 8/9 | `LANDSAT/LC08/C02/T1_L2` · `LANDSAT/LC09/C02/T1_L2` | Land Surface Temperature |
| Sentinel-2 | `COPERNICUS/S2_SR_HARMONIZED` | NDVI, NDBI, NDWI |
| Google Dynamic World | `GOOGLE/DYNAMICWORLD/V1` | Land cover classification |

**LST formula:** `DN × 0.00341802 + 149.0 − 273.15` (Band ST_B10, NASA official scaling)

**NDVI formula:** `(B8 − B4) / (B8 + B4)`

---

## Google Earth Engine Setup

GEE credentials are already configured in `backend/.env`. To reconfigure on a new machine:

1. Create a service account at Google Cloud Console → IAM & Admin → Service Accounts
2. Download the JSON key
3. Register at https://signup.earthengine.google.com/#!/service_accounts
4. Update `backend/.env`:

```env
GEE_SERVICE_ACCOUNT=your-sa@project.iam.gserviceaccount.com
GEE_KEY_FILE=gee-key.json
DATA_MODE=live
```

---

## Groq AI Setup (per user)

Each user supplies their own free Groq key — no cost to the server.

1. Go to **https://console.groq.com** → sign up free (no credit card)
2. API Keys → Create API Key (starts with `gsk_`)
3. Paste it in the app: **Global Analysis page → AI Key field**

The key is stored in the user's browser localStorage only. The backend accepts it as a request field and never stores it.

---

## Data Storage

Analysis results are stored in the **user's browser localStorage** (not the database):
- Last 5 analyses cached with 7-day expiry
- Loads instantly on revisit — no GEE call needed
- Auto-expires to keep data fresh

PostgreSQL stores only the `study_areas` table (city names and coordinates — static, tiny).

---

## Green Space Scoring

| Factor | Weight | Source |
|--------|--------|--------|
| Heat Score (from LST) | 35% | Landsat 8/9 |
| Vegetation Deficiency (from NDVI) | 25% | Sentinel-2 |
| Open Land Suitability (land cover) | 25% | Google Dynamic World |
| Accessibility (proximity to centre) | 15% | Computed |

Unsuitable land (built-up, water) is excluded automatically.

> Scores indicate environmental potential only — not verified land ownership or planning permissions.

---

## Performance

All GEE API calls are cached server-side for 10 minutes. On server startup, caches for temperature, vegetation, and land cover are pre-warmed automatically — so the first user visit is fast.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 · Vite · TypeScript · Tailwind CSS |
| Maps | React-Leaflet · Leaflet |
| Charts | Recharts |
| Backend | FastAPI · Uvicorn · Python 3.11 |
| Database | PostgreSQL 18 · SQLAlchemy |
| Satellite | Google Earth Engine Python API |
| AI | Groq (openai/gpt-oss-120b) |

---

## Important Notes

- **LST ≠ air temperature.** Land Surface Temperature is 5–15°C higher than air temperature in urban areas.
- **Google Dynamic World** is the only pretrained ML model — a CNN trained by Google/WRI on 5 billion Sentinel-2 pixels.
- The scoring formula is a weighted environmental index, not a neural network prediction.
- Never commit `backend/.env` or `backend/gee-key.json` — both are in `.gitignore`.

---

## Environment Variables

`backend/.env`:
```env
DATABASE_URL=postgresql://postgres:PASSWORD@localhost:5432/urbanheat_ai
CORS_ORIGINS=http://localhost:5173
GEE_SERVICE_ACCOUNT=your-sa@project.iam.gserviceaccount.com
GEE_KEY_FILE=gee-key.json
DATA_MODE=live
GROQ_API_KEY=gsk_...   # optional server key, users can supply their own
```

`frontend/.env`:
```env
VITE_API_BASE_URL=http://localhost:8000
```
