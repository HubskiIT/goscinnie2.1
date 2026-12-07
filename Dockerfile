FROM node:22-bookworm-slim AS baza

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl \
  && rm -rf /var/lib/apt/lists/* \
  && corepack enable

WORKDIR /app

FROM baza AS zaleznosci
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

FROM baza AS budowanie
ENV NEXT_TELEMETRY_DISABLED=1
COPY --from=zaleznosci /app/node_modules ./node_modules
COPY . .
RUN pnpm build

FROM baza AS uruchomienie
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

COPY --from=zaleznosci /app/node_modules ./node_modules
COPY --from=budowanie /app/.next ./.next
COPY package.json pnpm-lock.yaml next.config.ts tsconfig.json ./
COPY content ./content
COPY drizzle ./drizzle
COPY lib ./lib
COPY scripts ./scripts

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=60s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT:-3000}/api/zdrowie >/dev/null || exit 1

CMD ["sh", "scripts/start-produkcyjny.sh"]
