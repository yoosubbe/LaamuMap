# Module: Example

This chat works only on this module. **Before every task:**

1. Get the newest `main`: `git fetch origin main`, and work on top of it.
2. Read `module-kit/KIT.md` (the rules and everything this module may use) and the `CLAUDE.md` at the top (how to work with the owner).
3. Compare `kit` in `module.json` with `main-app/app/kit.json`. If the kit is newer, read `module-kit/CHANGES.md`, bring this module up to date, and raise `kit`.

## Limits
- Change only files in `modules/example`. Something missing in the kit: write it down for the main app chat, do not work around it.
- Build only after the owner writes "build".

## Before it is finished
- Raise `version` in `module.json`.
- `node module-kit/check.mjs modules/example` must say that it follows the kit.
- Try it with `bash tools/dev.sh`, on a phone size and a computer size, with invented data.
- `bash tools/make_release.sh example <version>` makes the update file.

## What belongs here
Write here what the module is for, in a few lines, and what the owner decided about it.
