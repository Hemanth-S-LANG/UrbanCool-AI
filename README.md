# UrbanHeat AI 🌡️🌿

**AI-Powered Urban Heat Island Detection & Green Space Recommendation System**

> Addresses UN SDG 13 (Climate Action) and SDG 11 (Sustainable Cities)

---

## What it does

UrbanHeat AI is a full-stack geospatial intelligence platform for Bengaluru, Karnataka that:

- Detects **Urban Heat Island zones** using Land Surface Temperature (LST) from Landsat 8/9
- Analyses **vegetation coverage** using NDVI/NDBI/NDWI from Sentinel-2
- Classifies **land cover** using Google Dynamic World (trees, grass, built-up, water, bare, shrub, crops)
- Recommends **priority locations for tree plantation** using a weighted AI scoring engine
- Shows **historical temperature and vegetation trends** (2022–2024)

---

## Quick Start

### Prerequisites
- Python 3.11
- Node.js 18+
- PostgreSQL 18 (already set up)

### 1. Backend
```powershell
cd "d:\Mini Project 5th sem\UrbanHeat-AI\backend"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```powershell
cd "d:\Mini Project 5th sem\UrbanHeat-AI\frontend"
npm run dev
```

### 3. Open browser
- **App:** http://localhost:5173
- **API docs:** http://localhost:8000/docs

---

## Project Structure

```
UrbanHeat-AI/
├── frontend/          # React + Vite + TypeScript + Tailwind
│   └── src/
│       ├── pages/     # 7 pages: Overview, Heatmap, Vegetation, Land Cover, Recommendations, History, Settings
│       ├── components/
│       ├── services/  # Axios API calls
│       ├── types/     # TypeScript interfaces
│       └── utils/     # Color helpers
├── backend/           # FastAPI + Python
│   └── app/
│       ├── api/       # 8 route modules
│       ├── services/  # Sample data engine
│       ├── core/      # Config
│       └── database/  # PostgreSQL connection + schema
└── data/
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard/summary` | KPI summary |
| GET | `/api/areas` | Study areas list |
| POST | `/api/satellite/analyze` | Trigger analysis |
| GET | `/api/temperature/heatmap/{id}` | LST GeoJSON |
| GET | `/api/temperature/statistics/{id}` | Temp stats |
| GET | `/api/vegetation/ndvi/{id}` | NDVI GeoJSON |
| GET | `/api/vegetation/statistics/{id}` | Vegetation stats |
| GET | `/api/landcover/{id}` | Land cover GeoJSON |
| GET | `/api/recommendations/{id}` | Green space recommendations |
| GET | `/api/history/{area_id}` | Historical records |

Full interactive docs: http://localhost:8000/docs

---

## Data Mode

**Current: Sample Data Mode**

All data is generated from realistic Bengaluru values based on published UHI research:
- LST ranges: 28°C–44°C (urban core hotter than green periphery)
- Known hot zones: Whitefield, Electronic City, Hebbal, Marathahalli
- Known green zones: Cubbon Park, Lalbagh, Bannerghatta, Yelahanka

### Enable Live Satellite Data (Google Earth Engine)

1. Sign up at https://earthengine.google.com
2. Run: `earthengine authenticate`
3. Update `backend/.env`:
```
GEE_SERVICE_ACCOUNT=your@project.iam.gserviceaccount.com
GEE_KEY_FILE=path/to/key.json
DATA_MODE=live
```

---

## Recommendation Scoring

| Factor | Weight |
|--------|--------|
| Heat Score (LST) | 35% |
| Vegetation Deficiency | 25% |
| Open Land Suitability | 25% |
| Accessibility | 15% |

> Scores indicate *potential suitability* only. Not verified land ownership or guaranteed cooling outcomes.

---

## Tech Stack

**Frontend:** React · Vite · TypeScript · Tailwind CSS · React-Leaflet · Recharts · Axios · Lucide

**Backend:** FastAPI · Uvicorn · Pydantic · SQLAlchemy · PostgreSQL

**Satellite:** Landsat 8/9 (LST) · Sentinel-2 (NDVI/NDBI/NDWI) · Google Dynamic World (Land Cover)

---

*LST ≠ air temperature. Land Surface Temperature measured by satellite differs from human-experienced air temperature.*
