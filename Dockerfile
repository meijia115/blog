# syntax=docker/dockerfile:1

# ---- Stage 1: build native deps, client assets & server TS ----
FROM node:26-slim AS builder

RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci; else npm install; fi

COPY tsconfig.json tsconfig.build.json ./
COPY scripts/build-client.mjs ./scripts/build-client.mjs
COPY public/assets ./public/assets
COPY src ./src

RUN npm run build \
  && npm prune --omit=dev

# ---- Stage 2: minimal runtime image ----
FROM node:26-slim AS runner

ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/data/blog.db \
    UPLOAD_DIR=/data/uploads

WORKDIR /app

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public

RUN mkdir -p /data/uploads /data/backups

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/index.js"]
