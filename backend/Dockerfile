FROM python:3.11-slim

WORKDIR /app

# Зависимости для PDF/системы
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Приложение будет слушать порт, указанный в корневом .env (BACKEND_PORT)
CMD ["python", "main.py"]