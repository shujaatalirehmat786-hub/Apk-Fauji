FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends aapt apksigner default-jre-headless clamav ca-certificates && apt-get clean
WORKDIR /service
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci --include=dev
COPY worker ./worker
COPY lib ./lib
USER node
CMD ["node","node_modules/tsx/dist/cli.mjs","worker/check.ts"]
