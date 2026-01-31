# Stage 1: Build
FROM node:20-slim AS build
WORKDIR /app

# Принимаем переменную из docker-compose
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL

# Копируем конфиги ИЗ папки frontend (так как контекст теперь — корень проекта)
COPY frontend/package*.json ./
RUN npm install

# Копируем всё содержимое папки frontend в текущую директорию /app
COPY frontend/ .

# Теперь Vite увидит переменную во время билда
RUN npm run build

# Stage 2: Production
FROM nginx:stable-alpine
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]