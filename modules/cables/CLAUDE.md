# Module: Cables

This chat works only on this module. **Before every task:**

1. Get the newest `main`: `git fetch origin main`, and work on top of it.
2. Read `module-kit/KIT.md` (the rules and everything this module may use) and the `CLAUDE.md` at the top (how to work with the owner).
3. Compare `kit` in `module.json` with `main-app/app/kit.json`. If the kit is newer, read `module-kit/CHANGES.md`, bring this module up to date, and raise `kit`.

## Limits
- Change only files in `modules/cables`. Something missing in the kit: write it down for the main app chat, do not work around it.
- Build only after the owner writes "build".

## Before it is finished
- Raise `version` in `module.json`.
- `node module-kit/check.mjs modules/cables` must say that it follows the kit.
- Try it with `bash tools/dev.sh`, on a phone size and a computer size, with invented data.
- `bash tools/make_release.sh cables <version>` makes the update file.

## What belongs here
The underground lines on the map: electricity, fiber, water and sewerage, with length, depth, size, material and the other details. Drawing them, taking them from the map drawing, and showing them to the public when the owner switches that on.

- `public/view.js` is the only file that people who are not signed in get. Sample lines never go to them.
- Other modules can ask for the lines close to a house: `app.ask('cables', 'near', { x, y, metres })`.
- It still uses the old names of rights, tables and addresses from version 1.9.0. Keep them.
