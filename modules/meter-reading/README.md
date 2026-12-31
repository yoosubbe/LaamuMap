# Meter reading

Meters, monthly readings, checking, bill amounts, reading lists and the list from paper. Version and rights are in `module.json`. Its chat starts with `CLAUDE.md`.

`server.js` starts it: `meters.js`, `readings.js`, `lists.js` and `prelist.js` hold the addresses, `ocr/` reads a photo of a list on the server itself. `public/main.js` is the start of the screens. `dial.js` finds the number on a photo of a meter, with the same reader. `public/walk.js` is the list and the cards of Read, `public/list.js` the list with its filters and confirming at the office, `public/every.js` Everyone, `public/scan.js` the reading list from paper.

A photo to confirm later, and "No access", are rows in `meter_reading_visits`. They are not readings and never count. On the phone they are in `queue` with `way: 'later'` or `way: 'access'`; an entry with `visit` confirms a photo that was sent before. Who sees everyone is decided in one place, `seesAll` in `readings.js`.

`public/all.js` is the list of all meters.

Tests, on a new test map after `setup_fresh.py` and `t18.py`: `tests/business.py`, then `tests/sheets.py` and `node tests/screens.cjs` for the screens. `tests/visits.py` and `node tests/flow.cjs` go through the whole way of a reading: own houses only, photo, Confirm, Confirm later, No access, the office, the manager.

`tests/meterlist.py` and `node tests/meterlist.cjs` go through the list of all meters: without a house, moving, deleting, and a right for each.

`printed.js` takes the printed lists of all meters as PDF (electricity, water, net meters). `pdf/` reads the PDF in its own process, `match.js` finds the house for a name on the list. A name without a house waits as a house without a place ("loose"). `settle` moves its meters when a house on the map gets that name. `list_name` of a meter is the "Reading list name": never send it to someone who may not see meters. `codes.js` holds what the codes of the lists are called. A net meter has a second number, `back`, next to the reading.

`tests/printed.py` makes its own invented PDFs (`make_pdf.py`). `python3 printed.py FOLDER` only writes them, for `node tests/printed.cjs FOLDER`.

`trial.js` is test mode. Test readings, photos and No access stand in `meter_reading_tests`, never in `readings` or `meter_reading_visits`. A phone asks for `month?t=1` and marks what it sends with `test`. The mark is given when the meter is read, not when it is sent. The routes for readings and photos look there first, by id. `public/gallery.js` has the two ways to a photo, and reads its date. A photo from the gallery has no place, only the words "From gallery", which give the flag `gallery`.

**Own list, closest house and dashboard (1.13.0).** `m.mine` in `public/read.js` says which meters are on the person's lists (given and own together), and a photo they still have to confirm. Reading, its counts, the list page and the colours on the map use only those. `nearer()` in `public/parts.js` sorts from the place of the phone and only starts again after some steps; `public/walk.js` brings the closest house to the front, unless someone touches the screen, has a house open or swiped to another one (until 25 m further). `public/dash.js` counts what the phone already has, `dash.js` gives the readings per day and per month: a reader gets only their own (403 for the rest). `sql/009.sql` gives the two new buttons to who had them before, sets the colours once and switches test mode on once, only where readings exist. `node tests/dash.cjs [FOLDER]` goes through all of it.

`tests/trial.py` and `node tests/trial.cjs FOLDER` go through test mode, the gallery, "Upload my list" and the names in the menu.

**The number on a photo (1.9.0).** `public/frame.js` lets the person put the number in a frame, and sends only that part, 15% wider on every side, to `readings/frame`. `ocr/meter.mjs` reads it with `ocr/meter.onnx`, a small reader trained only on drawn pictures of screens and number wheels. It gives several numbers with how sure it is. `choose` in `dial.js` takes one of them with the help of the reading before and the usual use, or none. When it is not sure, the reader for printed text has to see the same number (`agreed`). `whole` cuts electricity to whole units, and the triggers in `sql/006.sql` do the same for every other way in. `samples.js` keeps the small pictures with the confirmed number for training. Test: `node tests/frame.cjs`. `readings/look` and `readings/visits/<id>/look` stay for phones with an older version.

**My reading list and lists between friends (1.14.0).** A list has an owner: `listOf` in `public/read.js` knows `all`, `mine` (without those of friends), `f:<name>` (a row of `reading_lists` with `taken_from`) and `n:<own>|<name>`; for who sees everyone also `everyone` and `u:<number>`. `listPage({ whose, tab, back })` in `public/list.js` is one page for My reading list, All meters of someone who only reads, and what a tap on the dashboard opens. `friends.js` on the server has the Excel of exactly that page (`list.xlsx`) and the requests: `meter_reading_asks`, state `waiting`, `accepted`, `rejected` or `back`. Before a request is accepted, the friend gets the houses and meters, never a reading. Accepting puts the meters on the friend's own list with `taken_from`; what is there already stays. A request counts for its own month only, so `lists/own/copy` leaves those meters out. `GET meters` sends someone who only reads just the meters of their lists. `sql/010.sql` gives the button to who reads, and takes "Houses" from people who do nothing but read.

`tests/friends.py` and `node tests/friends.cjs [FOLDER]` go through it. The place that `dash.cjs` gives the map stays, so run `frame.cjs`, `trial.py`, `trial.cjs` and `printed.cjs` before it.
