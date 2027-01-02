# A new module

1. Copy `module-kit/example` to `modules/<id>`. The id is one short word in small letters, such as `water`.
2. In `module.json`: id, name, icon, about, version `1.0.0`, `kit` as in `main-app/app/kit.json`, the rights.
3. Change `example` everywhere to the new id, also in `sql/` and in `CLAUDE.md`.
4. `node module-kit/check.mjs modules/<id>` must say that it follows the kit.
5. Run it with `bash tools/dev.sh` and try it on a phone size and a computer size.
6. `bash tools/make_release.sh <id> 1.0.0` makes the update file.

The owner sees the new module in the menu after the update. Accounts that have every right get its rights. For everyone else the owner ticks them in a group, with the islands of that group, in People and rights.

## Text to start the chat of a module
> This chat is only for the LaamuMaps module **<name>**, in the folder `modules/<id>`. Read `modules/<id>/CLAUDE.md` first, then the newest `module-kit/KIT.md` and `module-kit/CHANGES.md` on the branch `main`. Change nothing outside `modules/<id>`. If the module needs something that the kit does not have, write it down for the main app chat.
