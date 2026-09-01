# Stage 1: Install dependencies
FROM node:22-bookworm-slim AS deps
WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY storefront_backend/package.json storefront_backend/package-lock.json ./
RUN npm ci

# Stage 2: Build the NestJS app
FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY shared ./shared
COPY storefront_backend/ ./
COPY --from=deps /app/node_modules ./node_modules

RUN npm run build
RUN npm prune --omit=dev

# Stage 3: Production runtime image
FROM node:22-bookworm-slim AS production
WORKDIR /app
ENV NODE_ENV=production

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --gid 1001 nodejs \
  && useradd --uid 1001 --gid nodejs --shell /bin/bash --create-home nodejs

COPY --from=build /app/package.json /app/package-lock.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/wwwroot ./wwwroot
COPY --from=build /app/shared /shared

RUN mkdir -p logs uploads \
  && chown -R nodejs:nodejs /app /shared

USER nodejs
EXPOSE 3000
CMD ["node", "dist/main.js"]