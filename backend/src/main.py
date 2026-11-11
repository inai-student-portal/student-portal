from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from src.config.database import engine, Base
from src.routers.auth import router as auth_router
from src.routers.profile import router as profile_router
from src.routers.clubs import router as clubs_router
from src.routers.admin import router as admin_router
from src.routers.news import router as news_router
from src.routers.events import router as events_router
from src.routers.dashboard import router as dashboard_router
from src.routers.upload import router as upload_router
from src.routers.pages import router as pages_router
from src.routers.settings import router as settings_router
from src.routers.teachers import router as teachers_router
from src.routers.programs import router as programs_router
from src.routers.documents import router as documents_router
from src.routers.partners import router as partners_router
from src.routers.resumes import router as resumes_router, moderation_router as resumes_moderation_router

# Legacy SQLite development databases retain automatic table creation during transition.
# PostgreSQL schema is managed exclusively by Alembic migrations.
from src.config.database import DATABASE_URL
if DATABASE_URL.startswith("sqlite"):
    Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Student Portal API",
    description="Backend для студенческого портала ИНАИ / КГИПИ",
    version="0.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth_router)
app.include_router(profile_router)
app.include_router(clubs_router)
app.include_router(admin_router)
app.include_router(news_router)
app.include_router(events_router)
app.include_router(dashboard_router)
app.include_router(upload_router)
app.include_router(pages_router)
app.include_router(settings_router)
app.include_router(teachers_router)
app.include_router(programs_router)
app.include_router(documents_router)
app.include_router(partners_router)
app.include_router(resumes_router)
app.include_router(resumes_moderation_router)

# Mount public media files. The directory must exist before StaticFiles initializes.
Path("uploads").mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

@app.get("/")
async def root():
    return {
        "message": "Student Portal API",
        "status": "ok"
    }

@app.get("/health")
async def health():
    return {"status": "healthy"}
