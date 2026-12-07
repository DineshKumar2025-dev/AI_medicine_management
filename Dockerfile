
# =====================================
# Stage 1: Build React frontend
# =====================================
FROM node:22-alpine AS frontend

WORKDIR /app

COPY package*.json ./

RUN npm ci

COPY . .

RUN npm run build


# =====================================
# Stage 2: Run FastAPI backend
# =====================================
FROM python:3.12-slim

WORKDIR /app

# Install Python dependencies
COPY API/requirements.txt ./API/requirements.txt

RUN pip install --no-cache-dir -r API/requirements.txt

# Copy backend
COPY API/ ./API/

# Copy React production build
COPY --from=frontend /app/dist ./dist

ENV PYTHONUNBUFFERED=1

EXPOSE 10000

CMD ["sh", "-c", "uvicorn API.main:app --host 0.0.0.0 --port ${PORT:-10000}"]
