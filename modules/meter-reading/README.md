# Meter reading

Meters, monthly readings, checking, bill amounts, reading lists and the list from paper. Version and rights are in `module.json`. Its chat starts with `CLAUDE.md`.

`server.js` starts it: `meters.js`, `readings.js`, `lists.js` and `prelist.js` hold the addresses, `ocr/` reads a photo of a list on the server itself. `public/main.js` is the start of the screens. `public/walk.js` is the list and the cards of Read, `public/scan.js` the reading list from paper.

Tests, on a new test map after `setup_fresh.py` and `t18.py`: `tests/business.py`, then `tests/sheets.py` and `node tests/screens.cjs` for the screens.
