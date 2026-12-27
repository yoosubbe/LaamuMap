# Module: Meter reading

This chat works only on this module. **Before every task:**

1. Get the newest `main`: `git fetch origin main`, and work on top of it.
2. Read `module-kit/KIT.md` (the rules and everything this module may use) and the `CLAUDE.md` at the top (how to work with the owner).
3. Compare `kit` in `module.json` with `main-app/app/kit.json`. If the kit is newer, read `module-kit/CHANGES.md`, bring this module up to date, and raise `kit`.

## Limits
- Change only files in `modules/meter-reading`. Something missing in the kit: write it down for the main app chat, do not work around it.
- Build only after the owner writes "build".

## Before it is finished
- Raise `version` in `module.json`.
- `node module-kit/check.mjs modules/meter-reading` must say that it follows the kit.
- Try it with `bash tools/dev.sh`, on a phone size and a computer size, with invented data.
- `bash tools/make_release.sh meter-reading <version>` makes the update file.

## What belongs here
Meters, monthly readings with photo and place, checking, bill amounts and prices, reading lists, the list from paper (also from a photo), work without internet, reading colours.

- People who are not signed in never see that this module exists. Never write its name in something they can open.
- Readings that wait on a phone may be from an older version. Never change what is already in the `queue` store, only add to it.
- Reading colours show only in Read mode.
- Never put names, phone numbers or meter numbers from the paper lists in code, tests or notes. `tests/make_test_list.py` makes an invented list.
- It still uses the old names of rights, tables and addresses from version 1.9.0. Keep them, phones and data depend on them.
