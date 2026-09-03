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

# Install system dependencies for OpenCV, Tesseract OCR, and image forensics
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libgl1 \
    libglib2.0-0 \
    libgomp1 \
    tesseract-ocr \
    && rm -rf /var/lib/apt/lists/*

# Install Python backend dependencies
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend application source code and pre-verified data
COPY backend/ ./

# Copy compiled frontend distribution from Stage 1 into the container
COPY --from=frontend-builder /app/frontend/dist /app/frontend_dist

# Ensure required storage directories exist
RUN mkdir -p data/uploads data/heatmaps data/sample_documents

# Expose standard ports (Render dynamically assigns $PORT at runtime)
EXPOSE 8000 10000

# Initialize/verify database provenance and launch unified server
CMD ["sh", "-c", "python -m app.db.init_db && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
