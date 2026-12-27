#!/bin/bash
# Run on the server as root:  bash new-key.sh update.pub
# Makes the running map accept updates signed with a new key.
set -euo pipefail
K=${1:?give the new update.pub}; grep -q 'BEGIN PUBLIC KEY' "$K"; D=/var/lib/laamumap
V=$(node -p "try{JSON.parse(require('fs').readFileSync('$D/version.json')).version}catch{''}"); A=/opt/laamumap/app; [ -n "$V" ] && [ -d "$D/updates/$V" ] && A=$D/updates/$V
cp -n "$A/update.pub" "$A/update.pub.old" || true; cat "$K" > "$A/update.pub"; laamumap restart; echo "  New key is in use in $A"
