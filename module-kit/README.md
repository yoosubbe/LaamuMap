# LaamuMaps module kit

Every module, now and later, follows this kit. The main app makes the kit. Module chats read it and do not change it.

| File | What it is for |
|---|---|
| `KIT.md` | The rules, and everything a module may use |
| `CHANGES.md` | What changed in every version of the kit, and what a module must do about it |
| `check.mjs` | Checks a module: `node module-kit/check.mjs modules/<id>` |
| `example/` | A small module that works. Copy it to start a new one |
| `NEW-MODULE.md` | The steps for a new module, and the text to start its chat with |

The version of the kit is in `main-app/app/kit.json`.
