#!/bin/bash
# bash tools/make_release.sh 1.9.1   ->  FonadhooMap-update-1.9.1.zip (works on Windows and Linux)
# Set the same version in code/app/package.json first. Needs node, npm, python3 and tools/update.key (see key.mjs).
set -euo pipefail
cd "$(dirname "$0")/.."; V=$1; grep -q "\"version\": \"$V\"" code/app/package.json || { echo "Set version $V in code/app/package.json first."; exit 1; }
R=$(mktemp -d); cp -r code/app "$R/app"; cd "$R/app"; npm ci --omit=dev --no-audit --no-fund
# The picture library for both systems, whatever computer this runs on.
X=$(node -p "require('./package.json').dependencies['@resvg/resvg-js']"); for p in win32-x64-msvc linux-x64-gnu; do T=$(npm pack "@resvg/resvg-js-$p@$X" --silent); mkdir -p "node_modules/@resvg/resvg-js-$p"; tar -xzf "$T" -C "node_modules/@resvg/resvg-js-$p" --strip-components=1; rm "$T"; done
# Windows needs the Cloudflare tunnel program in the ZIP. Linux has its own.
mkdir -p bin licenses; curl -fsSL -o bin/cloudflared.exe https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe; cp "$OLDPWD"/code/licenses-app/* licenses/
find node_modules/@resvg -maxdepth 1 -name 'resvg-js-*' ! -name '*win32-x64-msvc' ! -name '*linux-x64-gnu' -exec rm -rf {} +; rm -f package-lock.json node_modules/.package-lock.json
cd "$OLDPWD"; python3 tools/make_update.py "$R/app" "$V" "FonadhooMap-update-$V.zip"; rm -rf "$R"
