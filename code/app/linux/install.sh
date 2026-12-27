#!/bin/bash
# Installs the map on Debian 13, for example in a Proxmox container, and brings everything over from the old computer.
main() {
set -uo pipefail
U='{{URL}}'; D=/var/lib/laamumap; A=/opt/laamumap; export DEBIAN_FRONTEND=noninteractive LC_ALL=C.UTF-8
stop() { echo; echo "  Stopped: $1"; echo "  Your map on the old computer is not changed. You can run the same command again."; echo; exit 1; }
echo; echo "  Address map, version {{VERSION}}"; echo
[ "$(id -u)" = 0 ] || stop "please sign in as root."
. /etc/os-release; [ "${ID:-}" = debian ] && [ "${VERSION_ID%%.*}" -ge 13 ] || stop "this needs Debian 13. This system is ${PRETTY_NAME:-unknown}."
[ "$(uname -m)" = x86_64 ] || stop "this needs a 64-bit Intel or AMD computer."
[ -d /run/systemd/system ] || stop "this system was not started in the normal way (no systemd)."
[ ! -e $D/config.json ] || [ -e $D/move-from ] || stop "the map is already running here. To protect it, nothing was replaced."
echo "  1/5  Installing the database and other programs (this can take some minutes)"
L=/var/log/laamumap-install.log; : > $L
mkdir -p /etc/postgresql-common; [ -e /etc/postgresql-common/createcluster.conf ] || echo 'create_main_cluster = false' > /etc/postgresql-common/createcluster.conf
apt-get update </dev/null >>$L 2>&1 || stop "no connection to the Debian servers. Check the network of the container. Details: $L"
apt-get install -y --no-install-recommends postgresql nodejs ca-certificates tzdata wget </dev/null >>$L 2>&1 || stop "a program could not be installed. Details: $L"
PG=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1); [ -x "$PG/initdb" ] || stop "the database program was not found."
node -e 'const [a,b]=process.versions.node.split(".").map(Number);process.exit(a>20||a===20&&b>=11?0:1)' || stop "the Node program is too old."
echo "  2/5  Installing the Cloudflare tunnel program"
if ! command -v cloudflared >/dev/null; then
  mkdir -p --mode=0755 /usr/share/keyrings
  if wget -qO /usr/share/keyrings/cloudflare-main.gpg https://pkg.cloudflare.com/cloudflare-main.gpg; then
    echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' > /etc/apt/sources.list.d/cloudflared.list
    { apt-get update && apt-get install -y cloudflared; } </dev/null >>$L 2>&1
  fi
  command -v cloudflared >/dev/null || echo "       It could not be installed now. The map still works on your own network."
fi
echo "  3/5  Installing the map"
id laamumap >/dev/null 2>&1 || useradd --system --home-dir $D --shell /usr/sbin/nologin laamumap
systemctl stop laamumap >/dev/null 2>&1
rm -rf $A.new; mkdir -p $A.new; wget -qO- -T 60 -t 1 "$U/app" | tar -xz --no-same-owner -C $A.new && [ -s $A.new/app/start.mjs ] || stop "the program did not arrive. The command may be too old. Make a new one in the app."
rm -rf $A; mv $A.new $A; chown -R root:root $A; chmod -R u=rwX,go=rX $A; install -m 755 $A/laamumap /usr/local/bin/laamumap
mkdir -p $D; chown laamumap:laamumap $D; chmod 700 $D
printf 'FM_DATA=%s\nFM_PG=%s\nFM_TUNNEL=%s\nFM_NO_BROWSER=1\nTZ=UTC\n' "$D" "$PG" "$(command -v cloudflared || echo /usr/bin/cloudflared)" > /etc/laamumap.env
cat > /etc/systemd/system/laamumap.service <<S
[Unit]
Description=Address map
After=network-online.target
Wants=network-online.target
[Service]
User=laamumap
EnvironmentFile=/etc/laamumap.env
WorkingDirectory=$D
ExecStartPre=/bin/rm -f $D/database/postmaster.pid $D/running $D/stop.request
ExecStart=/usr/bin/node $A/launch.mjs
Restart=on-failure
RestartSec=5
KillMode=mixed
TimeoutStopSec=90
NoNewPrivileges=yes
[Install]
WantedBy=multi-user.target
S
echo "  4/5  Bringing over addresses, readings, photos and accounts"
echo "$U" > $D/move-from; chmod 600 $D/move-from
/usr/local/bin/laamumap bring-in "$U" || stop "the data did not arrive."
Z=$(cat $D/zone 2>/dev/null); [ -n "$Z" ] && [ -e "/usr/share/zoneinfo/$Z" ] && sed -i "s#^TZ=.*#TZ=$Z#" /etc/laamumap.env
echo "  5/5  Starting"
systemctl daemon-reload; systemctl enable laamumap >/dev/null 2>&1; systemctl restart laamumap
/usr/local/bin/laamumap restart >/dev/null || stop "the map did not start. Look at: laamumap log"
echo; echo "  Ready. Look at it in a browser on the same network:"; echo; laamumap status; echo
echo "  Check it and sign in with your usual account. Changes you make there now are NOT kept."
echo "  Then type this to switch your internet address to this container:"; echo; echo "      laamumap switch"; echo
}
main "$@"
