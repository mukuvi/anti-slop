# Build the workspace, then ship only the runtime.
FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages ./packages

RUN npm ci --no-audit --no-fund
RUN npm run build
RUN npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime

ENV NODE_ENV=production \
    ANTISLOP_HOST=0.0.0.0 \
    ANTISLOP_PORT=4319 \
    ANTISLOP_HOME=/data/antislop

WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl \
  && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /data/antislop \
  && chown -R node:node /app /data/antislop

COPY --from=build --chown=node:node /app /app

USER node
EXPOSE 4319

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD curl -fsS http://127.0.0.1:4319/api/health || exit 1

CMD ["node", "packages/backend/dist/index.js"]
