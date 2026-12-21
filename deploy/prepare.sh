#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
test -f .env.local
docker compose --env-file .env.local --profile proxy config -q
docker compose --env-file .env.local build web
echo "Build ready. No services started."
