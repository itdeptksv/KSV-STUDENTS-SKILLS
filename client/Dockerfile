# syntax=docker/dockerfile:1

# ── Stage 1: Build React 19 + Vite frontend ──
FROM node:24-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Pass deployed backend URL and Firebase client config at build time
ARG VITE_API_BASE_URL=https://kanchiskilleducation.cloud.run/api/v1
ARG VITE_DEMO_MODE=false
ARG VITE_LOCAL_MODE=false
ARG VITE_FIREBASE_API_KEY
ARG VITE_FIREBASE_AUTH_DOMAIN=kanchi-skill-education.firebaseapp.com
ARG VITE_FIREBASE_PROJECT_ID=kanchi-skill-education
ARG VITE_FIREBASE_STORAGE_BUCKET=kanchi-skill-education.appspot.com
ARG VITE_FIREBASE_MESSAGING_SENDER_ID
ARG VITE_FIREBASE_APP_ID
ARG VITE_FIREBASE_DATABASE_URL=https://kanchi-skill-education-default-rtdb.asia-southeast1.firebasedatabase.app
ARG VITE_FIREBASE_MEASUREMENT_ID

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_DEMO_MODE=$VITE_DEMO_MODE
ENV VITE_LOCAL_MODE=$VITE_LOCAL_MODE
ENV VITE_FIREBASE_API_KEY=$VITE_FIREBASE_API_KEY
ENV VITE_FIREBASE_AUTH_DOMAIN=$VITE_FIREBASE_AUTH_DOMAIN
ENV VITE_FIREBASE_PROJECT_ID=$VITE_FIREBASE_PROJECT_ID
ENV VITE_FIREBASE_STORAGE_BUCKET=$VITE_FIREBASE_STORAGE_BUCKET
ENV VITE_FIREBASE_MESSAGING_SENDER_ID=$VITE_FIREBASE_MESSAGING_SENDER_ID
ENV VITE_FIREBASE_APP_ID=$VITE_FIREBASE_APP_ID
ENV VITE_FIREBASE_DATABASE_URL=$VITE_FIREBASE_DATABASE_URL
ENV VITE_FIREBASE_MEASUREMENT_ID=$VITE_FIREBASE_MEASUREMENT_ID

RUN npm run build

# ── Stage 2: Serve static SPA with Nginx on Cloud Run PORT ──
FROM nginx:alpine AS runtime
ENV PORT=8080

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/templates/default.conf.template

EXPOSE 8080
CMD ["nginx", "-g", "daemon off;"]
