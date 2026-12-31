from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.core.config import settings
from app.database.connection import check_db_connection
from app.api import dashboard, areas, satellite, temperature, vegetation, landcover, recommendations, history, analyze, gemini


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Pre-warm GEE caches on startup so first user visit is fast."""
    import asyncio
    async def warmup():
        await asyncio.sleep(5)  # let server finish starting
        try:
            from app.api.temperature import _get_grids as temp_grids
            from app.api.vegetation import _get_grids as veg_grids
            from app.api.landcover import _get_grids as lc_grids
            print("Pre-warming temperature cache...")
            temp_grids("2024-03-01", "2024-05-30")
            print("Pre-warming vegetation cache...")
            veg_grids("2024-03-01", "2024-05-30")
            print("Pre-warming land cover cache...")
            lc_grids(2024)
            print("All caches warm ✓")
        except Exception as e:
            print(f"Cache warmup failed (non-fatal): {e}")
    asyncio.create_task(warmup())
    yield


app = FastAPI(
    title="UrbanHeat AI API",
    description="AI-Powered Urban Heat Island Detection & Green Space Recommendation System",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router)
app.include_router(areas.router)
app.include_router(satellite.router)
app.include_router(temperature.router)
app.include_router(vegetation.router)
app.include_router(landcover.router)
app.include_router(recommendations.router)
app.include_router(history.router)
app.include_router(analyze.router)
app.include_router(gemini.router)


@app.get("/")
def root():
    db_ok = check_db_connection()
    return {
        "app": "UrbanHeat AI",
        "version": "1.0.0",
        "status": "running",
        "data_mode": settings.DATA_MODE,
        "database": "connected" if db_ok else "disconnected",
        "gee_configured": bool(settings.GEE_KEY_FILE),
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {"status": "ok"}
