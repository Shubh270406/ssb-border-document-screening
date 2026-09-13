import os
from pathlib import Path
# cv2 import is optional for environments without OpenCV/numpy compatibility.
# It is only required for face detection at runtime.
# We lazily import it in get_face_cascade() and fall back to a stub if unavailable.
try:
    import cv2  # type: ignore
except Exception:  # pragma: no cover
    cv2 = None  # type: ignore

BASE_DIR = Path(__file__).resolve().parent.parent.parent
STATIC_DATA_DIR = BASE_DIR / "data"
SAMPLE_DOCUMENTS_DIR = STATIC_DATA_DIR / "sample_documents"
ASSETS_DIR = BASE_DIR / "app" / "core" / "assets"
FACE_CASCADE_PATH = ASSETS_DIR / "haarcascade_frontalface_default.xml"

# Writable runtime directory for SQLite DB, uploads, and generated heatmaps.
# On Vercel (or when STATIC_DATA_DIR is read-only), defaults to /tmp/sih_data.
# In local development, falls back to STATIC_DATA_DIR if writable.
_default_runtime_dir = "/tmp/sih_data" if (os.getenv("VERCEL") or not os.access(STATIC_DATA_DIR, os.W_OK)) else str(STATIC_DATA_DIR)
RUNTIME_DATA_DIR = Path(os.getenv("RUNTIME_DATA_DIR", _default_runtime_dir))
DATA_DIR = RUNTIME_DATA_DIR
UPLOAD_DIR = RUNTIME_DATA_DIR / "uploads"
HEATMAP_DIR = RUNTIME_DATA_DIR / "heatmaps"

# Ensure directories exist where permitted
try:
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    HEATMAP_DIR.mkdir(parents=True, exist_ok=True)
    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
except OSError:
    pass

# System & Inference Metadata
PIPELINE_VERSION = "2.0.0"
AI_INFERENCE_MODE = "LOCAL / OFFLINE"

# Database & Security
RUNTIME_DB_PATH = RUNTIME_DATA_DIR / "sih_screening.db"
TEMPLATE_DB_PATH = STATIC_DATA_DIR / "sih_screening.db"
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{RUNTIME_DB_PATH}")
DEFAULT_DEV_SECRET = "sih2026-ssb-secure-secret-key-change-in-prod"
SECRET_KEY = os.getenv("JWT_SECRET_KEY", os.getenv("SECRET_KEY", DEFAULT_DEV_SECRET))
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 8 # 8 hours for checkpoint duty shift

if SECRET_KEY == DEFAULT_DEV_SECRET and (os.getenv("VERCEL") or os.getenv("ENV_PROFILE") == "production"):
    import logging
    logging.getLogger("uvicorn.error").warning(
        "CRITICAL SECURITY WARNING: Default insecure JWT secret key detected in production environment! "
        "Set JWT_SECRET_KEY in server environment variables immediately."
    )

# Upload Security Constraints
# Vercel's edge gateway enforces a strict 4.5MB request payload limit.
# We default MAX_UPLOAD_MB to 4MB (configurable via MAX_UPLOAD_MB) to prevent 413 gateway rejections.
MAX_UPLOAD_MB = int(os.getenv("MAX_UPLOAD_MB", "4"))
MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png"}

# Configurable Risk Scoring Constants
RISK_LOW_THRESHOLD = float(os.getenv("RISK_LOW_THRESHOLD", "30.0"))
RISK_HIGH_THRESHOLD = float(os.getenv("RISK_HIGH_THRESHOLD", "65.0"))
TAMPERING_WEIGHT = float(os.getenv("TAMPERING_WEIGHT", "0.40"))
FACE_WEIGHT = float(os.getenv("FACE_WEIGHT", "0.35"))
VALIDATION_WEIGHT = float(os.getenv("VALIDATION_WEIGHT", "0.25"))
DUPLICATE_FACE_THRESHOLD = float(os.getenv("DUPLICATE_FACE_THRESHOLD", "82.0"))

def get_face_cascade():
    """Return a face cascade classifier or a stub when OpenCV is unavailable.
    """
    # If OpenCV is present, attempt to load the cascade as before.
    if cv2 is not None:
        if FACE_CASCADE_PATH.exists():
            cascade = cv2.CascadeClassifier(str(FACE_CASCADE_PATH))
            if not cascade.empty():
                return cascade
        cv2_data = getattr(cv2, "data", None)
        if cv2_data and hasattr(cv2_data, "haarcascades"):
            default_path = os.path.join(cv2_data.haarcascades, "haarcascade_frontalface_default.xml")
            if os.path.exists(default_path):
                cascade = cv2.CascadeClassifier(default_path)
                if not cascade.empty():
                    return cascade
    # Fallback stub that mimics the required interface.
    class _DummyCascade:
        def detectMultiScale(self, *args, **kwargs):
            return []
    return _DummyCascade()
