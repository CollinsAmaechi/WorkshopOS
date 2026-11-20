
FROM node:24-alpine

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY client/package.json ./client/package.json
COPY server/package.json ./server/package.json

RUN pnpm install --frozen-lockfile

COPY client ./client

WORKDIR /app/client

EXPOSE 5173

CMD ["pnpm", "exec", "vite", "--host", "0.0.0.0"]
