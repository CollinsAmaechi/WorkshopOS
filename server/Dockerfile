
FROM node:24-alpine

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY server/package.json ./server/package.json
COPY client/package.json ./client/package.json

RUN corepack enable && pnpm install --frozen-lockfile

COPY server ./server

RUN pnpm --filter server prisma:generate
RUN pnpm --filter server build

EXPOSE 3000

CMD ["pnpm", "--filter", "server", "start"]
