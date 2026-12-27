# Fonadhoo address map
Read `HANDOVER.md` first. It holds the decisions, the design, the data and what is left to do.

## Working with the owner
- He is not a programmer. He writes short messages, often from an iPhone, in the Maldives (UTC+5). Reply short, in plain words, easy to read on a phone. No jargon.
- New wish = write it down and show a sample picture. **Do not build until he writes "build".** Then build everything that is noted, test it, and give him one ZIP that he uploads in the app.
- Never ask for passwords, tokens or keys in chat. The Cloudflare token is typed only in the app (Settings, Internet access). The move command is secret.

## Rules that never change
- Everything on screen is English. Addresses have an English and a Dhivehi name; search finds both. Dhivehi uses the Faruma font.
- The map looks like his SVG: its own lines, white background. No block numbers.
- People who are not signed in never see: owners, details, contact numbers, meters, readings, bills, house photos, sample lines, the Google key, houses without a place, or that a door is marked. The server must not send it. Hiding it on the screen is not enough.
- Never write "council" or "meter reading" (or meter readers) anywhere that people see without signing in.
- No purple. The theme is Slate `#435d70` with a glass look.
- Rights are given per person, never in groups. The server checks them on every request.
- Reading colours show only in Read mode.
- The secret update key is never sent, committed or published.
- Do not copy names, phone numbers or meter numbers from his paper lists, or anything personal from his electricity bill, into code, tests, samples or notes. Use `tests/make_test_list.py`.

## Commands
- Run: `bash tools/dev.sh` (not as root), then http://localhost:8080
- Tests on a new empty map: `python3 tests/make_test_list.py /tmp/slist.jpg`, `python3 tests/setup_fresh.py`, `python3 tests/t18.py`. Screens: a new empty map again, `setup_fresh.py`, `mk_users.py`, `n_list.py`
- Release: raise the version in `code/app/package.json`, then `bash tools/make_release.sh 1.9.1`

## Code habits
- Plain JavaScript modules, no framework, no build step. Text goes in with `h()`, never as HTML.
- A new file in `public/` must be added to the `APP` list in `public/sw.js`, or saved phones break.
- Database changes are a new numbered file (next: `009.sql`) plus its line in `db.js`. Never change an old one.
- One ZIP must work on Windows (Node 24) and on Debian 13 (Node 20).
