# Production image for the SSU Result Portal
FROM node:20-alpine AS base
# Prisma's query engine needs OpenSSL on Alpine
RUN apk add --no-cache libc6-compat openssl

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY prisma ./prisma/
RUN npm ci

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV GRADE_CARD_STORAGE_PATH=/app/storage/grade-cards

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
# Full node_modules: the Prisma CLI applies the schema at start-up, tsx runs the seed
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/tsconfig.json ./tsconfig.json
# Cached grade card PDFs are written here at runtime
RUN mkdir -p /app/storage/grade-cards && chown -R nextjs:nodejs /app/storage

USER nextjs
EXPOSE 3000

# Apply schema changes (refuses anything that would lose data), then start
CMD ["sh", "-c", "node node_modules/prisma/build/index.js db push --skip-generate && node server.js"]
