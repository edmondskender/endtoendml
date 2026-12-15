# Stufe 1: Pakete installieren. uv selbst kommt nicht ins fertige Image.
FROM python:3.12-slim AS builder
COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /bin/
# Python aus dem Image nutzen und für einen schnelleren Start vorkompilieren
ENV UV_PYTHON_DOWNLOADS=never UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
WORKDIR /app
COPY pyproject.toml uv.lock ./
# nur die Pakete der API, ohne "dev" und "train"
RUN uv sync --frozen --no-default-groups --no-install-project

# Stufe 2: Webseite bauen. Node und node_modules kommen nicht ins fertige Image.
FROM node:26-slim AS web
WORKDIR /web
COPY web/package.json web/package-lock.json ./
# installiert genau die Versionen aus package-lock.json
RUN npm ci
COPY web/ ./
RUN npm run build

# Stufe 3: das fertige Image
FROM python:3.12-slim
# einfacher Benutzer ohne Administratorrechte
RUN useradd --create-home app
WORKDIR /app

# Was sich selten ändert, zuerst: Docker baut erst ab der ersten Änderung neu
COPY --from=builder /app/.venv .venv
COPY models/champion/model.onnx models/champion/model.onnx
COPY src/ src/
COPY --from=web /web/dist web/dist

ENV PATH="/app/.venv/bin:$PATH" \
    PYTHONPATH=/app/src \
    PYTHONUNBUFFERED=1 \
    MODEL_PATH=models/champion/model.onnx

USER app
EXPOSE 8000
# 0.0.0.0: auch von außerhalb des Containers erreichbar.
# Manche Clouds geben den Port über die Variable PORT vor, sonst gilt 8000.
CMD ["sh", "-c", "exec uvicorn endtoendml.api:app --host 0.0.0.0 --port ${PORT:-8000}"]
