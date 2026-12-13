FROM python:3.13-slim

# --- Install Tesseract OCR Engine ---
# Clean any partial lists and update apt
RUN apt-get update && \
    apt-get clean && \
    rm -rf /var/lib/apt/lists/*

# Install system dependencies
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        tesseract-ocr \
        libtesseract-dev \
        && rm -rf /var/lib/apt/lists/*

# --- Set Work Directory ---
WORKDIR /ocr_worker

# --- Copy Requirements and Install Python Deps ---
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# --- Copy Worker Code ---
COPY worker.py .

# --- Environment Configuration ---
# These can be overridden at runtime via Render env vars
ENV OCR_WORKER_HOST=0.0.0.0
ENV OCR_WORKER_PORT=10000
ENV TESSERACT_CMD=/usr/bin/tesseract

# --- Expose Render's Default Port ---
EXPOSE 10000

# --- Start the OCR Worker ---
CMD ["python", "worker.py"]