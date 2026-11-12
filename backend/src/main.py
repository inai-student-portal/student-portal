from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path
import json
import logging
import os
import re
import sys
import time
from uuid import uuid4
from fastapi import Request
from fastapi.responses import JSONResponse
from src.config.database import engine, Base
from src.routers.auth import router as auth_router
from src.routers.mfa import router as mfa_router
from src.routers.profile import router as profile_router
from src.routers.clubs import router as clubs_router
from src.routers.admin import router as admin_router
from src.routers.news import router as news_router
from src.routers.search import router as search_router
from src.routers.events import router as events_router
from src.routers.dashboard import router as dashboard_router
from src.routers.upload import router as upload_router, PUBLIC_IMAGE_DIRS, UPLOAD_DIR
from src.routers.pages import router as pages_router
from src.routers.settings import router as settings_router
from src.routers.teachers import router as teachers_router
from src.routers.programs import router as programs_router
from src.routers.documents import router as documents_router, file_router as documents_files_router
from src.routers.partners import router as partners_router
from src.routers.resumes import router as resumes_router, moderation_router as resumes_moderation_router

# Legacy SQLite development databases retain automatic table creation during transition.
# PostgreSQL schema is managed exclusively by Alembic migrations.
from src.config.database import DATABASE_URL
if DATABASE_URL.startswith("sqlite"):
    from src.config.legacy_sqlite import upgrade_legacy_sqlite
    # One-time safe compatibility upgrade for existing local SQLite databases.
    # Production PostgreSQL remains Alembic-managed.
    upgrade_legacy_sqlite(engine, DATABASE_URL)
    Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Student Portal API",
    description="Backend для студенческого портала ИНАИ / КГИПИ",
    version="0.1.0"
)

# Credentialed browser requests must use explicit trusted origins, never '*'.
allowed_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
if not allowed_origins or "*" in allowed_origins:
    raise RuntimeError("CORS_ORIGINS must contain explicit trusted origins")
if os.getenv("DEBUG", "true").strip().lower() != "true":
    if any(not origin.startswith("https://") for origin in allowed_origins):
        raise RuntimeError("Production CORS_ORIGINS must use HTTPS")
    if os.getenv("COOKIE_SECURE", "false").strip().lower() != "true":
        raise RuntimeError("Production COOKIE_SECURE must be true")

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)

@app.middleware("http")
async def reject_cross_origin_cookie_writes(request: Request, call_next):
    """Block CSRF for cookie-authenticated unsafe HTTP methods.

    CLI clients can still authenticate via Bearer without browser cookies.
    """
    if request.method in {"POST", "PUT", "PATCH", "DELETE"} and request.cookies.get("auth_token"):
        origin = request.headers.get("origin", "").rstrip("/")
        if origin not in allowed_origins:
            return JSONResponse(status_code=403, content={"detail": "Invalid request origin"})
    return await call_next(request)

# Structured request-level access logs, without IP address, query string,
# body, file names, passwords or cookies. Use route templates for low-cardinality
# labels (and to avoid leaking private student identifiers in URL paths).
request_logger = logging.getLogger("portal.requests")
if not request_logger.handlers:
    log_handler = logging.StreamHandler(sys.stdout)
    log_handler.setFormatter(logging.Formatter("%(message)s"))
    request_logger.addHandler(log_handler)
request_logger.setLevel(logging.INFO)
request_logger.propagate = False

REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9-]{1,64}$")


@app.middleware("http")
async def structured_request_log(request: Request, call_next):
    raw_id = request.headers.get("x-request-id", "")
    request_id = raw_id if REQUEST_ID_RE.fullmatch(raw_id) else uuid4().hex
    request.state.request_id = request_id
    status_code = 500
    started = time.perf_counter()
    try:
        response = await call_next(request)
        status_code = response.status_code
        response.headers["X-Request-ID"] = request_id
        return response
    finally:
        route = request.scope.get("route")
        route_name = getattr(route, "path", "unmatched")
        # Never write request.url.path or query string to logs.
        request_logger.info(json.dumps({
            "event": "http_request",
            "request_id": request_id,
            "route": route_name,
            "method": request.method,
            "status": status_code,
            "duration_ms": round((time.perf_counter() - started) * 1000, 2),
        }, separators=(",", ":")))


# Include routers
app.include_router(auth_router)
app.include_router(mfa_router)
app.include_router(profile_router)
app.include_router(clubs_router)
app.include_router(admin_router)
app.include_router(news_router)
app.include_router(search_router)
app.include_router(events_router)
app.include_router(dashboard_router)
app.include_router(upload_router)
app.include_router(pages_router)
app.include_router(settings_router)
app.include_router(teachers_router)
app.include_router(programs_router)
app.include_router(documents_router)
app.include_router(documents_files_router)
app.include_router(partners_router)
app.include_router(resumes_router)
app.include_router(resumes_moderation_router)

# Only explicitly public image folders are mounted as static media.
# Documents never use StaticFiles: /uploads/documents/{name} checks publication
# and the current user's role before serving bytes.
for category in sorted(PUBLIC_IMAGE_DIRS):
    (UPLOAD_DIR / category).mkdir(parents=True, exist_ok=True)
    app.mount(
        f"/uploads/{category}",
        StaticFiles(directory=str(UPLOAD_DIR / category)),
        name=f"media-{category}",
    )
(UPLOAD_DIR / "documents").mkdir(parents=True, exist_ok=True)

@app.get("/")
async def root():
    return {
        "message": "Student Portal API",
        "status": "ok"
    }

@app.get("/health")
async def health():
    """Liveness check: the FastAPI process can accept HTTP requests."""
    return {"status": "healthy"}


@app.get("/ready")
def ready():
    """Readiness: database is reachable and the persistent media path is usable.

    Report only generic failure information to avoid exposing infrastructure.
    """
    from sqlalchemy import text

    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        if not UPLOAD_DIR.is_dir() or not os.access(UPLOAD_DIR, os.W_OK):
            raise RuntimeError("Media path is not writable")
    except Exception:
        return JSONResponse(status_code=503, content={"status": "not_ready"})
    return {"status": "ready"}
