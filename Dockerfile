FROM node:22-bookworm
WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund && ./node_modules/.bin/prisma generate

COPY . .
RUN npm run validate && npm run build:game
RUN install -d -o node -g node -m 700 /app/.buzzamos
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["sh", "-e", "scripts/start-container.sh"]
