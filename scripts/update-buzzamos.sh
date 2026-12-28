#!/usr/bin/env bash
# Run on Hetzner as the user who owns ~/apps/Buzzamos.
set -euo pipefail

deploy_buzzamos() {
  cd "$HOME/apps/Buzzamos"
  exec 9>"$(git rev-parse --git-path buzzamos-deploy.lock)"
  flock -n 9 || { echo "Another Buzzamos update is running." >&2; return 1; }

  if [[ $(git branch --show-current) != main ]] || ! git diff --quiet HEAD --; then
    echo "Expected main with no local changes to tracked files. Check git status." >&2
    return 1
  fi

  echo "Updating Buzzamos from $(git rev-parse --short HEAD)..."
  git pull --ff-only origin main
  if [[ $(git rev-parse HEAD) != "$(git rev-parse FETCH_HEAD)" ]]; then
    echo "Local commits differ from GitHub main. Deployment stopped." >&2
    return 1
  fi
  local revision
  revision=$(git rev-parse --short HEAD)
  local -a compose=(docker compose -p buzzamos -f docker-compose.yml -f docker-compose.hetzner.yml)

  echo "Checking production configuration and building $revision..."
  "${compose[@]}" config --quiet
  "${compose[@]}" run --rm --no-deps nginx nginx -t
  "${compose[@]}" build game

  echo "Starting services and waiting for health checks..."
  "${compose[@]}" up -d --wait --wait-timeout 120 postgres redis
  "${compose[@]}" up -d --no-deps --force-recreate --wait --wait-timeout 180 game
  # Recreate the proxy so it mounts the current nginx.conf after a Git update.
  "${compose[@]}" up -d --no-deps --force-recreate --wait --wait-timeout 60 nginx
  "${compose[@]}" ps

  echo "Checking the public endpoint..."
  local response
  response=$(curl -fsS --connect-timeout 5 --max-time 10 --retry 4 --retry-delay 3 \
    --retry-all-errors "https://buzzamos.party/health?deploy=$revision")
  if [[ $response != '{"ok":true}' ]]; then
    echo "Unexpected health response. Check the game and Nginx logs." >&2
    return 1
  fi
  echo "Buzzamos $revision deployed successfully. https://buzzamos.party"
}

deploy_buzzamos
