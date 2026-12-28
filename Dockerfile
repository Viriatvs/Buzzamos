FROM node:22-bookworm
WORKDIR /app

COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci --no-audit --no-fund && ./node_modules/.bin/prisma generate

COPY . .
RUN npm run validate && npm run build
RUN mkdir /app/content && cp -R data/gabriel data/library data/host.json data/game_config.json /app/content/ && chown -R node:node /app/content
ENV BUZZ_CONTENT_DIR=/app/content
RUN install -d -o node -g node -m 700 /app/.buzzamos
ENV NODE_ENV=production
USER node
EXPOSE 3000
CMD ["sh", "-e", "scripts/start-container.sh"]
