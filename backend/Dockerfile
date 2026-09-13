FROM python:3.11-slim

# Set environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    AI_INFERENCE_MODE="LOCAL / OFFLINE" \
    OFFLINE_MODE=true

WORKDIR /app

# Install minimal system dependencies for OpenCV and Tesseract OCR
RUN apt-get update && apt-get install -y --no-install-recommends \
    libglib2.0-0 \
    libgomp1 \
    tesseract-ocr \
    tesseract-ocr-eng \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/* /var/cache/apt/* /tmp/*

# Install python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt \
    && find /usr/local/lib/python3.11 -name '__pycache__' -exec rm -rf {} + 2>/dev/null || true

# Copy application source code and canonical seed data
COPY app ./app
COPY data/sample_documents ./data/sample_documents
COPY data/sih_screening.db ./data/sih_screening.db

# Ensure storage directories exist
RUN mkdir -p data/uploads data/heatmaps

# Expose port
EXPOSE 8000

# Run database migration/initialization and launch server
CMD ["sh", "-c", "python -m app.db.init_db && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
