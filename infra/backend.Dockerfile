FROM python:3.14.4-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app/src/backend
COPY requirements.lock requirements.lock
RUN pip install --no-cache-dir -r requirements.lock
COPY src/backend src/backend
COPY alembic.ini alembic.ini
RUN useradd --create-home tasktrack
USER tasktrack
EXPOSE 8000
# Forwarded client addresses are trusted only from FORWARDED_ALLOW_IPS (uvicorn's default
# is 127.0.0.1 and ::1). compose.yml sets it to the web proxy's fixed address.
CMD ["uvicorn", "tasktrack.main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
