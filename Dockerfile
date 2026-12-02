# syntax=docker/dockerfile:1

# ── Stage 1: build the React + Vite client ──
FROM node:24-slim AS client-build
WORKDIR /app/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# ── Stage 2: production runtime (Express API + static client) ──
FROM node:24-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app/server

COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

COPY server/ ./
# Serve the built client from server/public (see server/app.js).
COPY --from=client-build /app/client/dist ./public

EXPOSE 8080
CMD ["node", "server.js"]