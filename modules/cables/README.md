# Cables

The underground lines on the map (electricity, fiber, water and sewerage) and their details. Version and rights are in `module.json`. Its chat starts with `CLAUDE.md`.

`server.js` starts it. `lines.js` holds the lines, `work.js` the drawing tools, points and files, `ai.js` reads an Illustrator or PDF file. `public/view.js` is the small part for everyone. The rest of `public/` is only for people who are signed in: `main.js` starts it, `show.js` paints, `road.js` finds the way along a road, `draw.js` draws a line, `tools.js` works on a line that is there, `file.js` brings in a file.

Test, on a new test map after `setup_fresh.py`: `python3 modules/cables/tests/pipes.py`. After `tests/islands.py`: `python3 modules/cables/tests/islands.py`.

## Since 1.2.0 (28 December 2026)
The owner asked for tools to draw, then sent his own drawing and wrote "start this module only". Sample pictures: project files, `cables-drawing-tools/`.
- **Drawing:** follow the road, left, middle or right of it, feet from the plots, depth in feet, stick, zoom circle, straight corners, exact length.
- **On a line that is there:** go on, lines to houses, a second line beside it, cut, join.
- **Points:** cabinet, DP (there or planned), junction. Water: valve. Sewerage: catch pit, manhole, pump, with cover and bottom level.
- **Pipes:** size, slope and the level at both ends. With one level and the slope, the other level is worked out.
- **Bring in a file:** the owner's Illustrator file, with the layers Main Cables, Customer Cable, Cable Junction, Existing CAB & DP and Planned DP. It is placed by its house names. "Take back" hides everything of a file again. The file and its positions never go into this repository.
- **Lines without depth:** one depth for all of them, because his file has none.

Depth and distance are kept in metres and shown in feet. Levels are in metres. Lines to houses, points, levels and distances never go to people who are not signed in.

## Since 1.2.2: several islands (kit 1.4.0)
Not a wish of the owner for Cables, only keeping up with the kit.
- When the drawing of an island moves, its lines and points go along, also in the copies kept with older maps (`moveAlong` in `lines.js`).
- The map file and the older maps are of Fonadhoo, so they leave out the lines of other islands.
- A cabling file is compared with one island at a time, and the card names the island.

## Next change
- Since kit 1.4.1 `map.moved` also comes when one block moves a little (up to half a metre a time). `move` then changes only the spots on that block. `moveAlong` moves a line only when its middle point is on it, so a line that only ends there stays behind. When `turn` is 0 and `size` is 1, call `move` for every spot of every line and point. Raise `kit` to 1.4.1.

## Wanted from the main app
- `islandAt` for many spots at once. It reads all plots for every spot, so `lines.js` asks once for every 20 units.
- The road finder of the main app in `kit.js`. The module has its own now (`road.js`).
- Icons: magnet, right angle, beside, cut, continue.
- Mouse move and double click while `app.busy` is on.
- A thinner line in `lines()`, for lines to houses.
