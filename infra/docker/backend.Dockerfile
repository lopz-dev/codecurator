FROM docker:27-cli AS docker-cli

FROM python:3.11-slim

WORKDIR /app

# Copy Docker CLI binary from the official Docker image
COPY --from=docker-cli /usr/local/bin/docker /usr/local/bin/docker

# Install deps first for layer caching
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ .

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
