FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY ui.css ui.tsx settings.tsx settings.css ./
RUN npm run build
FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --create-home taxi
COPY migrations migrations
COPY static static
COPY --from=build /app/static/ static/
COPY server.py engine.py ./
USER taxi
ENV HOST=0.0.0.0 PORT=5180 PYTHONUNBUFFERED=1
EXPOSE 5180
CMD ["python","server.py"]
