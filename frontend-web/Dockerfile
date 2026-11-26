# =========================================================================
# Multi-stage Dockerfile for Angular 19 Frontend + Nginx
# =========================================================================

# Stage 1: Build Angular Application
FROM node:20-alpine AS build
WORKDIR /app

# Cache node dependencies
COPY package*.json ./
RUN npm ci

# Copy source code and build for production
COPY . .
RUN npm run build

# Stage 2: Nginx Web Server
FROM nginx:alpine

# Remove default nginx static assets
RUN rm -rf /usr/share/nginx/html/*

# Copy built application from builder stage
COPY --from=build /app/dist/frontend-web/browser /usr/share/nginx/html

# Copy custom Nginx configuration with API proxy and SPA fallback
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
