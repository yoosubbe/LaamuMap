# Cables

The underground lines on the map (electricity, fiber, water and sewerage) and their details. Version and rights are in `module.json`. Its chat starts with `CLAUDE.md`.

`server.js` and `lines.js` hold the addresses. `public/main.js` is for people who are signed in, `public/view.js` is the small part for everyone.

## Wish: tools for drawing (28 December 2026). Not built, waits for "build"
Sample pictures: project files, `cables-drawing-tools/`.

Now: every point is tapped by hand, lines cut across plots, and the finger hides the point.

1. **Road:** tap the start and the end, the line follows the road.
2. **Side of the road:** left, middle or right, and how many metres from the plots.
3. **Stick:** a point jumps to a line, the end of a line or a plot corner that is close. A zoom circle shows what is under the finger.
4. **Straight and Length:** 90° corners, and the length of a piece typed in metres.
5. **Beside:** a new line next to one that is there, at a set distance.
6. **Houses:** tap houses, each gets a short line from the main cable.
7. **Continue, Cut, Join:** go on with a line, make two of one, or one of two.
8. On a computer: the next piece and its length follow the mouse. Double-click finishes, Esc stops.

Added after the owner's own drawing (28 December 2026):
- Distance from the plots and depth in feet, set while drawing and written on the line. Depth is needed; the owner's file has none.
- Two sizes of line: main cable, and the thin lines to houses that end just inside the plot.
- Points on the lines: cabinet (CAB), distribution point (DP, existing or planned) and junction, with their number.
- Bring in the owner's Illustrator file (layers Main Cables, Customer Cable, Cable Junction, Existing CAB & DP, Planned DP). It has another scale. Fitted by house names it lay within about one drawing unit of the plots for most edges. The file and its positions never go into this repository.
- To ask: which kind of cable the file shows.

Needed from the main app chat, only after "build":
- The road finder (`main-app/app/public/road.js`: `roads`, `reach`, `roadNear`, `wayFrom`) in `kit.js`, for 1 and 2.
- Icons: magnet, right angle, beside, cut, continue.
- A way to hear the mouse move and a double click while `app.busy` is on, for 8.
