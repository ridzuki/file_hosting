
FROM python:3.12-slim AS builder

WORKDIR /build

COPY requirements.txt .
RUN pip install --no-cache-dir --user -r requirements.txt

FROM python:3.12-slim AS runtime

RUN useradd --create-home --shell /bin/bash app

WORKDIR /app

COPY --from=builder /root/.local /home/app/.local
ENV PATH=/home/app/.local/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    HOST=0.0.0.0 \
    PORT=8000 \
    STATIC_DIR=static \
    MEDIA_DIR=images \
    LOGDIR=logs

COPY app/ ./app/
COPY static/ ./static/

RUN mkdir -p images logs && chown -R app:app /app /home/app/.local

USER app

EXPOSE 8000

CMD ["python", "-m", "app.main"]
