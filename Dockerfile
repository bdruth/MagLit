FROM node:24.24.0-alpine@sha256:deb5d6677935319519001805859a80efb24b45a7e9e291f574809f3b938eba6f AS base

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 maglit
COPY --from=builder /app/public ./public
COPY --from=builder --chown=maglit:nodejs /app/.next/standalone ./
COPY --from=builder --chown=maglit:nodejs /app/.next/static ./.next/static
USER maglit
EXPOSE 3000
CMD ["node", "server.js"]
