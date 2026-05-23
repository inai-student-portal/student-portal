from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from src.config.database import engine, Base
from src.routers.auth import router as auth_router
from src.routers.profile import router as profile_router
from src.routers.clubs import router as clubs_router
from src.routers.admin import router as admin_router

# Create database tables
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

@app.get("/")
async def root():
    return {
        "message": "Student Portal API",
        "status": "ok"
    }

@app.get("/health")
async def health():
    return {"status": "healthy"}
