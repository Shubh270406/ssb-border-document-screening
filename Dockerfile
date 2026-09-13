# ==============================================================================
# SIH26188 — Single-Container Multi-Stage Production Dockerfile
# Serves React/Vite Frontend + FastAPI/OpenCV/Tesseract Forensics on ONE Public Port
# ==============================================================================

# ------------------------------------------------------------------------------
# Stage 1: Build React/Vite Frontend
# ------------------------------------------------------------------------------
FROM node:20-alpine AS frontend-builder

WORKDIR /app/frontend

# Install dependencies
COPY frontend/package*.json ./
RUN npm ci

# Copy frontend source and build optimized production bundle
COPY frontend/ ./
RUN npm run build

# ------------------------------------------------------------------------------
# Stage 2: Production Python Backend + Unified Workstation
# ------------------------------------------------------------------------------
FROM python:3.11-slim

# Prevent Python from writing .pyc files and buffer stdout/stderr
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    AI_INFERENCE_MODE="LOCAL / OFFLINE" \
    OFFLINE_MODE=true \
    FRONTEND_DIST_DIR="/app/frontend_dist"

WORKDIR /app

# Install minimal runtime system dependencies for OpenCV, Tesseract OCR, and image forensics
# Omit build-essential and libgl1 to save ~230MB in production image
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 \
    libgomp1 \
    tesseract-ocr \
    tesseract-ocr-eng \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/* /var/cache/apt/* /tmp/*

# Install Python backend dependencies
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt \
    && find /usr/local/lib/python3.11 -name '__pycache__' -exec rm -rf {} + 2>/dev/null || true

# Copy production backend application source code and pre-verified canonical database
COPY backend/app ./app
COPY backend/data/sample_documents ./data/sample_documents
COPY backend/data/sih_screening.db ./data/sih_screening.db

# Copy compiled frontend distribution from Stage 1 into the container
COPY --from=frontend-builder /app/frontend/dist /app/frontend_dist

# Ensure required runtime storage directories exist
RUN mkdir -p data/uploads data/heatmaps

# Expose standard ports (Render dynamically assigns $PORT at runtime)
EXPOSE 8000 10000

# Initialize/verify database provenance and launch unified server
CMD ["sh", "-c", "python -m app.db.init_db && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
