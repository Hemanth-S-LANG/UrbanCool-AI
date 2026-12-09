from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.database.connection import check_db_connection
from app.api import dashboard, areas, satellite, temperature, vegetation, landcover, recommendations, history, analyze, gemini

app = FastAPI(
    title="UrbanHeat AI API",
    description="AI-Powered Urban Heat Island Detection & Green Space Recommendation System",
    version="1.0.0",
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
