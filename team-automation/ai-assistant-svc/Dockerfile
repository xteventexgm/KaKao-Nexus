# ==============================================================================
# KAKAO NEXUS — ai-assistant-svc Dockerfile (Python 3.12 Alpine, no-root)
# Hardened (OPS-04 / IA-05): Alpine + apk upgrade elimina CVEs de Debian slim.
# Build: docker build -t kakao-nexus-ai-assistant team-automation/ai-assistant-svc
# ==============================================================================
FROM python:3.12-alpine AS runner

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8001

RUN apk upgrade --no-cache

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

RUN adduser -D -u 10001 appuser && chown -R appuser:appuser /app
USER appuser

EXPOSE 8001
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8001/health/live', timeout=3)" || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8001"]
