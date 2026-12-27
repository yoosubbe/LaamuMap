#!/bin/bash
# bash tools/make_release.sh 2.0.1                 ->  LaamuMaps-update-2.0.1.zip (main app with its modules, for Windows and Linux)
# bash tools/make_release.sh meter-reading 1.0.1   ->  LaamuMaps-meter-reading-1.0.1.zip (one module)
# Set the same version first, in main-app/app/package.json or in the module.json. Needs node, npm, python3 and the secret key (see sign.mjs).
set -euo pipefail
cd "$(dirname "$0")/.."; ROOT=$PWD; R=$(mktemp -d); trap 'rm -rf "$R"' EXIT
module(){ # module <id> <target folder>: a clean copy with the packages it needs, without tests and notes
  node module-kit/check.mjs "modules/$1"
  mkdir -p "$2"; tar -C "modules/$1" --exclude=node_modules --exclude=tests --exclude='*.md' -cf - . | tar -C "$2" -xf -
  [ -f "$2/package-lock.json" ] && (cd "$2"; npm ci --omit=dev --no-audit --no-fund --silent); rm -f "$2/package-lock.json" "$2/node_modules/.package-lock.json"
}
if [ $# -eq 2 ]; then
  I=$1; V=$2; [ -f "modules/$I/module.json" ] || { echo "There is no module $I."; exit 1; }
  grep -q "\"version\": \"$V\"" "modules/$I/module.json" || { echo "Set version $V in modules/$I/module.json first."; exit 1; }
  module "$I" "$R/m"; python3 tools/make_update.py "$R/m" "$V" "LaamuMaps-$I-$V.zip" "$I"; exit
fi
V=$1; grep -q "\"version\": \"$V\"" main-app/app/package.json || { echo "Set version $V in main-app/app/package.json first."; exit 1; }
tar -C main-app/app --exclude=node_modules -cf - . | (mkdir "$R/app"; tar -C "$R/app" -xf -); cd "$R/app"; npm ci --omit=dev --no-audit --no-fund --silent
# The picture library for both systems, whatever computer this runs on.
X=$(node -p "require('./package.json').dependencies['@resvg/resvg-js']"); for p in win32-x64-msvc linux-x64-gnu; do T=$(npm pack "@resvg/resvg-js-$p@$X" --silent); mkdir -p "node_modules/@resvg/resvg-js-$p"; tar -xzf "$T" -C "node_modules/@resvg/resvg-js-$p" --strip-components=1; rm "$T"; done
# Windows needs the Cloudflare tunnel program in the ZIP. Linux has its own.
mkdir -p bin licenses; curl -fsSL -o bin/cloudflared.exe https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe; cp "$ROOT"/main-app/licenses-app/* licenses/
find node_modules/@resvg -maxdepth 1 -name 'resvg-js-*' ! -name '*win32-x64-msvc' ! -name '*linux-x64-gnu' -exec rm -rf {} +; rm -f package-lock.json node_modules/.package-lock.json
cd "$ROOT"; for d in modules/*/; do m=$(basename "$d"); [ -f "$d/module.json" ] && module "$m" "$R/app/modules/$m"; done
python3 tools/make_update.py "$R/app" "$V" "LaamuMaps-update-$V.zip"
