#!/bin/sh
set -e

# Match server/storage.ts. Never fall back to SQLite after a failed migration.
if [ -n "$DATABASE_URL" ] && [ -z "$BUZZ_DB" ]; then
  ./node_modules/.bin/prisma migrate deploy
else
  echo "Using SQLite. Mount persistent storage to keep rooms and results across deployments."
fi

exec node --import tsx server/index.ts
