# LaamuMaps
Read `HANDOVER.md` first. It holds the decisions, the design, the data and what is left to do.

- `main-app`: the map, houses, people and rights, settings, updates. Only the main app chat changes it, and the module kit.
- `modules/<id>`: one module each. Read its `CLAUDE.md`, then the newest `module-kit/KIT.md` and `module-kit/CHANGES.md`, before every change.
- When the main app changes something that modules use: raise `main-app/app/kit.json` and write it in `module-kit/CHANGES.md` and `KIT.md`.

## Working with the owner
- He is not a programmer. He writes short messages, often from an iPhone, in the Maldives (UTC+5). Reply short, in plain words, easy to read on a phone. No jargon.
- New wish = write it down and show a sample picture. **Do not build until he writes "build".** Then build everything that is noted, test it, and give him one ZIP that he uploads in the app.
- Never ask for passwords, tokens or keys in chat. The Cloudflare token is typed only in the app (Settings, Internet access). The move command is secret.

## Rules that never change
- Everything on screen is English. Addresses have an English and a Dhivehi name; search finds both. Dhivehi uses the Faruma font.
- The map looks like his SVG: its own lines, every line in its place, no block numbers. Since 2.2.0 it has soft map colours (sea, beach, white roads, sand plots, thin grey lines), changed in Settings, Map colours. His drawing in the database keeps its own colours.
- People who are not signed in never see: owners, details, contact numbers, meters, readings, bills, house photos, sample lines, the Google key, houses without a place, that a door is marked, or the house marks (lived in, under construction, empty) unless the switch in Public map is on. The server must not send it. Hiding it on the screen is not enough.
- Never write "council" or "meter reading" (or meter readers) anywhere that people see without signing in.
- No purple. The theme is Slate `#435d70` with a glass look.
- The owner makes groups with islands, ticks and people. A tick counts only on the islands of its own group. People in no group have their own rights on all islands. The server checks right and island on every request (`can(user, right, island)`); on an island without a tick a person gets exactly the public's answer.
- Reading colours show only in Read mode.
- The secret update key is never sent, committed or published.
- Do not copy names, phone numbers or meter numbers from his paper lists, or anything personal from his electricity bill, into code, tests, samples or notes. Use `tests/make_test_list.py`.

## Commands
- Run: `bash tools/dev.sh` (not as root), then http://localhost:8080
- Tests on a new empty map: `python3 tests/make_test_list.py /tmp/slist.jpg`, `python3 tests/setup_fresh.py`, `python3 tests/t18.py`. New things of 2.1.0, on another new empty map: `setup_fresh.py`, `t21.py`. New things of 2.2.0: `setup_fresh.py`, `t18.py`, `fill.py`, `t22.py`. The location button (2.2.1): `turn.py`. The menu names (2.3.0): `mk_users.py`, `menu.py`. Drawing by driving (2.4.0): `node tests/block.mjs`, `collect.py`. Islands (2.5.0): a new empty map, `setup_fresh.py`, `islands.py`. Driving and correcting (2.6.0): each on a new empty map, `setup_fresh.py`, then `drive.py`, or `FM_DATA=<its data folder> node tests/learn.mjs`. The open map (2.7.0): `openmap.py` and `causeway.py` (2.7.1), after `islands.py`. Island files and open roads (2.8.0): `islefile.py` and `openroads.py`, after `islands.py`. Lost fingers (2.8.1): `touch.py`, and a long drive: `longdrive.py`, on any map with a place. First visit and rides (2.9.0): `visit.py` after `islands.py`, and on another one `FM_DATA=<its data folder> node tests/shape.mjs` (a drawing that gets its right size). `collectturn.py` after `setup_fresh.py`. Two lanes, without a server: `node tests/lanes.mjs`. The new Gan map, green shore and names (2.10.0): `newgan.py prepare` on 2.9.0, then `newgan.py check` (and `--back`) after the update, `names.py`, `ways.py` (directions between the islands). Names from the map of 2023 (2.10.1): `names2023.py save` before the update, `check` after it. Rows that slide sideways (2.10.2): `slide.py`. The nine islands (2.11.0): `isles.py`, and `V="1.35 2" ISLE=Maavah FM_DATA=<its data folder> node tests/alone.mjs` (blocks that move by themselves), on a new map with `isles.json` and its real place. Places, drafts and what visitors get (2.12.0): `place.py`, on a new map with `gan.json`, `isles.json` and its real place. The clean Gan: `FM_DATA=<its data folder> node tests/cleangan.mjs prepare` on 2.11.1, `check` after the update. Groups with rights by island (2.13.0): `groups.py`, then `groupsui.py`, on a map with Fonadhoo and Gan. The packed map and the copy on the phone (2.14.0): `saved.py` after `setup_fresh.py`. Statistics (2.15.0): `FM_SQL="<runs one line of SQL>"` `stats.py` after `setup_fresh.py`. The map in pieces (2.16.0): `pieces.py` on a map with islands (with `all` on an own one: it takes everything), and with `gan.json` `FM_DATA=<its data folder> node tests/strips.mjs`. Edit the map (2.17.0), on a new map with `gan.json` and its real place: `node tests/change.mjs` (`ONE=1` or `ONE=2` for one island), then `changeui.py` (`SIZE=phone` or `computer`). Settings and the link (2.18.0): `link.py` after `setup_fresh.py`; the long road: `node tests/twovillages.mjs` on a new map with `isles.json` and its real place. Islands in Statistics (2.19.0): `FM_SQL="<...>"` `islestats.py` on a new map with `gan.json`, `isles.json` and its real place. A test that reads the map as a visitor needs the header `X-App`. The older tests need a map without `isles.json`. `ui.py` and `ui.mjs` find the menu for all tests. Screens: a new empty map again, `setup_fresh.py`, `mk_users.py`, `n_list.py` (its first part, uploading a list, is older than Meter reading 1.3.0: for lists use `modules/meter-reading/tests/screens.cjs`). `FM_URL` points them to another address
- Nothing lost by an update: `tests/fill.py` and `tests/same.py save x.json` on the old version, `tests/same.py check x.json` on the new one
- The same in the database itself, every row: `FM_DATA=<data folder> node tests/rows.mjs save x.json`, then `check x.json`
- Does a module follow the kit: `node module-kit/check.mjs modules/<id>`
- The drawings of Gan are not in this public repository: `node --expose-gc tools/gan.mjs <project files>/gan-map` makes `main-app/app/gan.json` (never commit it) from `ready-2`: the whole drawing, which older plot is which, the names to check, the clean shapes (`clean.json`), the green shore (`green.json`) and the details. A release needs that file in `main-app/app` first, otherwise a new map has no Gan
- The nine islands of 2.11.0 the same way: `node tools/isles.mjs <project files>/nine-islands` makes `main-app/app/isles.json` (never commit it). A release needs it too
- The open map of all islands: `python3 tools/openmap.py <project files>/nine-islands/open-map` makes `main-app/app/public/openmap.js` (open data, committed). The credit "© OpenStreetMap" must stay on the map wherever something of the open map shows (`openSeen` in `map.js`); a small "i" is enough after 7 seconds, and where only the drawings show
- Release: raise the version in `main-app/app/package.json`, then `bash tools/make_release.sh 2.0.1`. One module: raise it in its `module.json`, then `bash tools/make_release.sh cables 1.0.1`. Then `node tools/publish.mjs`

## Code habits
- Never `pointer-events:none` on something that slides or scrolls: an iPhone then does not slide it.
- Plain JavaScript modules, no framework, no build step. Text goes in with `h()`, never as HTML.
- `public/sw.js` gets its list of files from the server, so a new file in `public/` is saved on phones by itself.
- Database changes are a new numbered file (next: `028.sql`) plus its line in `db.js`. Never change an old one.
- One ZIP must work on Windows (Node 24) and on Debian 13 (Node 20).
