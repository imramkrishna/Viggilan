FROM node:22-slim AS builder
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@11.9.0 --activate

# Copy all workspace manifests so --frozen-lockfile validates cleanly,
# while --filter installs only @viggilan/web (including its build devDependencies).
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/core/package.json packages/core/
COPY packages/graphs/package.json packages/graphs/

RUN pnpm install --frozen-lockfile --filter @viggilan/web

COPY apps/web apps/web

# Next.js bakes NEXT_PUBLIC_* into the client bundle during `next build`.
ARG NEXT_PUBLIC_API_URL=https://api.viggilan.com
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL

RUN pnpm --filter @viggilan/web run build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=8080

COPY --from=builder --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=builder --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=node:node /app/apps/web/public ./apps/web/public

USER node
EXPOSE 8080

CMD ["node", "apps/web/server.js"]
