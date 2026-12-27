#!/bin/bash
# Runs the app on a Linux computer for development: bash tools/dev.sh    then open http://localhost:8080
# Needs node 20.11 or newer and PostgreSQL 16 or newer (only its programs, no running service). Not as root.
# All data goes to ./devdata. Delete that folder to start again. The first page makes the first account.
set -euo pipefail
cd "$(dirname "$0")/.."; [ -d main-app/app/node_modules ] || (cd main-app/app && npm ci --no-audit --no-fund)
for m in modules/*/; do [ -f "$m/package-lock.json" ] && [ ! -d "$m/node_modules" ] && (cd "$m" && npm ci --no-audit --no-fund); done
PG=${FM_PG:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}; [ -x "$PG/initdb" ] || { echo "PostgreSQL was not found. Install it or set FM_PG to its bin folder."; exit 1; }
FM_MODULES="$PWD/modules" FM_DATA="$PWD/devdata" FM_PG="$PG" FM_NO_BROWSER=1 exec node main-app/app/start.mjs
