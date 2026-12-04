# Multi-stage build: install deps, build Next.js in standalone mode, run with plain Node.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Rewrites and NEXT_PUBLIC_* values are baked in at build time.
ARG API_ORIGIN=http://backend:8000
ARG NEXT_PUBLIC_API_HEALTH_URL=
ENV API_ORIGIN=$API_ORIGIN \
    NEXT_PUBLIC_API_HEALTH_URL=$NEXT_PUBLIC_API_HEALTH_URL \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup -S app && adduser -S app -G app
COPY --from=build /app/public ./public
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
USER app
EXPOSE 3000
CMD ["node", "server.js"]
