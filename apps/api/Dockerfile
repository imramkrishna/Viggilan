FROM node:22-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssh-client \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@11.9.0 --activate

# Copy all workspace manifests so --frozen-lockfile validates cleanly,
# while --filter installs only @viggilan/api and its workspace dependencies.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/core/package.json packages/core/
COPY packages/graphs/package.json packages/graphs/

RUN pnpm install --frozen-lockfile --prod --filter @viggilan/api...

COPY packages/core packages/core
COPY packages/graphs packages/graphs
COPY apps/worker apps/worker
COPY apps/api apps/api

RUN chown -R node:node /app
USER node

WORKDIR /app/apps/api
ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["./node_modules/.bin/tsx", "src/index.ts"]
