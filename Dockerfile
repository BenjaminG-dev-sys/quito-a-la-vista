FROM node:24-slim AS base
WORKDIR /app
RUN npm install --global pnpm@10.28.0
COPY package.json pnpm-lock.yaml ./

FROM base AS build
RUN pnpm install --frozen-lockfile --ignore-scripts
COPY . .
RUN DATABASE_URL=postgres://build pnpm build

FROM base
ENV NODE_ENV=production
RUN pnpm install --frozen-lockfile --prod --ignore-scripts
COPY --from=build /app/build build
COPY scripts/migrate.js scripts/
COPY db/migrations db/migrations
USER node
EXPOSE 3000
CMD ["sh", "-c", "node scripts/migrate.js && exec node build"]
