#!/bin/bash
# Once, on the server as root, before update 2.0.0:
#   curl -fsSL https://raw.githubusercontent.com/yoosubbe/LaamuMap/main/tools/first-update.sh | bash
# The old key that signed updates is gone. This lets the running map accept the new one. It changes nothing else.
set -euo pipefail
D=/var/lib/laamumap; stop(){ echo; echo "  Stopped: $1"; echo; exit 1; }
[ "$(id -u)" = 0 ] || stop "run this as root."
command -v laamumap >/dev/null && [ -d /opt/laamumap/app ] || stop "the map is not installed on this computer."
V=$(node -p "try{JSON.parse(require('fs').readFileSync('$D/version.json')).version}catch{''}"); A=/opt/laamumap/app; [ -n "$V" ] && [ -d "$D/updates/$V" ] && A=$D/updates/$V
N=$(node -p "JSON.parse(require('fs').readFileSync('$A/package.json')).version")
[ -e "$A/update.pub.old" ] || cp "$A/update.pub" "$A/update.pub.old"
cat > "$A/update.pub" <<'KEY'
-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA24cR7qdWlScsWycANRi9DUAvJKcUVYUN812vG2pZ9Ds=
-----END PUBLIC KEY-----
KEY
laamumap restart >/dev/null </dev/null || stop "the map did not start again. Look at: laamumap log"
echo; echo "  Done. The map (version $N) can take the update now."; echo "  Open the map, Settings, Update the app, and choose the ZIP file."; echo
