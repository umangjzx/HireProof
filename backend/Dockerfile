FROM python:3.13-slim
# Tesseract reads screenshots.
RUN apt-get update && apt-get install -y --no-install-recommends tesseract-ocr && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY requirements.txt constraints.txt ./
RUN pip install --no-cache-dir -r requirements.txt -c constraints.txt
COPY app ./app
# /data holds the database. The app does not run as root.
RUN useradd --uid 10001 app && mkdir /data && chown app /data
USER app
ENV PYTHONUNBUFFERED=1
# One process only: usage limits and running scans are kept in memory.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
