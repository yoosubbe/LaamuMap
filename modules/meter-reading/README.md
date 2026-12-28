# Meter reading

Meters, monthly readings, checking, bill amounts, reading lists and the list from paper. Version and rights are in `module.json`. Its chat starts with `CLAUDE.md`.

`server.js` starts it: `meters.js`, `readings.js`, `lists.js` and `prelist.js` hold the addresses, `ocr/` reads a photo of a list on the server itself. `public/main.js` is the start of the screens. `dial.js` finds the number on a photo of a meter, with the same reader. `public/walk.js` is the list and the cards of Read, `public/list.js` the list with its filters and confirming at the office, `public/every.js` Everyone, `public/scan.js` the reading list from paper.

A photo to confirm later, and "No access", are rows in `meter_reading_visits`. They are not readings and never count. On the phone they are in `queue` with `way: 'later'` or `way: 'access'`; an entry with `visit` confirms a photo that was sent before. Who sees everyone is decided in one place, `seesAll` in `readings.js`.

`public/all.js` is the list of all meters.

Tests, on a new test map after `setup_fresh.py` and `t18.py`: `tests/business.py`, then `tests/sheets.py` and `node tests/screens.cjs` for the screens. `tests/visits.py` and `node tests/flow.cjs` go through the whole way of a reading: own houses only, photo, Confirm, Confirm later, No access, the office, the manager.

`tests/meterlist.py` and `node tests/meterlist.cjs` go through the list of all meters: without a house, moving, deleting, and a right for each.
