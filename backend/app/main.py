import os
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.core.database import get_db, get_db_type, check_db_connection
from app.core.config import DATA_DIR, UPLOAD_DIR, HEATMAP_DIR, SAMPLE_DOCUMENTS_DIR, STATIC_DATA_DIR, PIPELINE_VERSION
from app.db.init_db import init_db
from app.api.v1.router import api_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        init_db()
    except Exception as e:
        import logging
        logging.getLogger("uvicorn.error").warning(f"Database bootstrap notice during lifespan: {e}")
    yield

app = FastAPI(
    title="SSB Document Screening System",
    description="AI-Based Fake Identity & Document Screening Platform for Sashastra Seema Bal (SIH26188)",
    version="1.0.0",
    lifespan=lifespan
)

# CORS configuration
cors_origins_env = os.getenv("CORS_ORIGINS")
if cors_origins_env:
    origins = [orig.strip() for orig in cors_origins_env.split(",") if orig.strip()]
    allow_creds = True
else:
    origins = ["*"]
    allow_creds = False

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=allow_creds,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure runtime storage directories exist before mounting
try:
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    HEATMAP_DIR.mkdir(parents=True, exist_ok=True)
except OSError:
    pass

# Mount static storage directories for uploaded document scans and generated heatmaps
app.mount("/static/uploads", StaticFiles(directory=str(UPLOAD_DIR), check_dir=False), name="uploads")
app.mount("/static/heatmaps", StaticFiles(directory=str(HEATMAP_DIR), check_dir=False), name="heatmaps")

# Mount read-only bundled sample documents
sample_docs_dir = SAMPLE_DOCUMENTS_DIR if SAMPLE_DOCUMENTS_DIR.exists() else (STATIC_DATA_DIR / "sample_documents")
if sample_docs_dir.exists():
    app.mount("/static/sample_documents", StaticFiles(directory=str(sample_docs_dir)), name="sample_documents")

# Include API Router
app.include_router(api_router, prefix="/api/v1")



# Health check endpoint (always accessible for container orchestrators/Render/Vercel)
@app.get("/health")
@app.get("/api/v1/health")
def health_check(db: Session = Depends(get_db)):
    db_connected, db_msg = check_db_connection(db)
    db_type = get_db_type()
    return {
        "system": "SSB AI Document Screening Platform",
        "status": "ONLINE" if db_connected else "DEGRADED",
        "database": "connected" if db_connected else "disconnected",
        "database_type": db_type,
        "database_details": db_msg,
        "checkpoint": "Multi-Checkpoint Frontier Grid",
        "version": PIPELINE_VERSION
    }

# Production Single-Container Web Service (Frontend SPA + Backend API)
FRONTEND_DIST = Path(os.getenv("FRONTEND_DIST_DIR", "/app/frontend_dist"))
if not FRONTEND_DIST.exists() or not (FRONTEND_DIST / "index.html").exists():
    for candidate in [
        Path(__file__).resolve().parent.parent.parent / "frontend" / "dist",
        Path(__file__).resolve().parent.parent.parent.parent / "frontend" / "dist",
        Path(__file__).resolve().parent.parent / "frontend" / "dist",
    ]:
        if candidate.exists() and (candidate / "index.html").exists():
            FRONTEND_DIST = candidate
            break

if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend_assets")

    @app.get("/")
    async def serve_root(request: Request):
        accept = request.headers.get("accept", "")
        # Web browsers requesting web pages explicitly include 'text/html'
        if "text/html" not in accept:
            from app.core.database import SessionLocal
            db = SessionLocal()
            try:
                return health_check(db)
            finally:
                db.close()
        return FileResponse(FRONTEND_DIST / "index.html")

    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        if full_path.startswith(("api/", "static/", "health")):
            from fastapi import HTTPException
            raise HTTPException(status_code=404, detail="Not Found")
        target = FRONTEND_DIST / full_path
        if full_path and target.is_file():
            return FileResponse(target)
        return FileResponse(FRONTEND_DIST / "index.html")
else:
    @app.get("/")
    def root_health(db: Session = Depends(get_db)):
        return health_check(db)

