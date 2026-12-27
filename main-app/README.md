# Main app

LaamuMaps itself: the map, search, houses, directions, requests, photos, people and rights, locations, settings, updates, and the kit that modules use.

| | |
|---|---|
| `app/server.js`, `app/start.mjs` | The server and how it starts |
| `app/modules.js`, `app/manifest.js`, `app/kit.json` | Finds, checks and connects the modules |
| `app/updates.js` | Updates from a file or from GitHub |
| `app/001.sql` and so on | The database. Never change an old one |
| `app/public` | The screens. `kit.js` is what modules may use |
| `app/linux`, `windows` | Starting and installing on Debian and Windows |
