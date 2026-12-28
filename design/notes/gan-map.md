# Wish: the map of Gan, from three files

Not built. Waits for his files, then a sample picture, then "build".

His words (28 December 2026): "i have a map of gan but gan has 3 wards, so the map is 3 file. if i upload it and then use mapping points to set its location you can adjust it according. i will upload the completed whole file later"

## How we read it
- Gan is a second island beside Fonadhoo. Fonadhoo stays as it is.
- Each ward drawing gets its own points and its own place on the world (`fit` in `public/geo.js`: moved, turned, resized, never bent). Two points are the least, three show a mistake.
- The three are then brought into one Gan drawing.
- Later one whole file replaces the three. Names, meters and lines stay with their houses.

## What the app does today
- `locations` holds only Fonadhoo. Maps, houses and points do not know which location they belong to.
- `maps.js` refuses a drawing with another artboard size, and a published drawing replaces the current one. So the Gan files must not go into Settings, Map file.
- `match` in `mapscan.js` pairs old and new plots by overlap and can only shift. For the whole file the old plots must first be placed with the points of both drawings.

## What the files are (28 December 2026)
Three PDFs, not SVG: Thundi, Mathimaradhoo, Mukurimagu. CorelDRAW, A3, dated April and May 2017. Real lines. They, the scripts and the sample pictures are in the project files, `gan-map/`.

- `source/clean.py` makes a clean SVG of each, 5 times larger. `mapscan.js` then finds 794, 766 and 368 closed areas. Some are blocks or parts of a football field, not plots.
- About 630 areas have a name as real text. About 170 more have names drawn as shapes: they must be read by eye and checked. A plot can have its name in two pieces of text.
- Dhivehi text is in an old font with Latin letters, backwards. `clean.py` turns it into Unicode. A few of these words on plots may be names of people: ask before they become public.
- Left out: red dots with numbers such as 810-3 and the red dotted borders (they look like telephone cabinets and their areas), yellow marks, and the grey of some plots.
- The scales differ: plots in Mathimaradhoo are drawn at about 0.6 of the size in the other two. No shared border was found, so every ward needs its own points.

## The points
Nine, three for each ward, are marked in `1 Points to send.jpg`. He can send coordinates in the chat, so the wards can be joined before the app has a screen for it. Positions on the sheet (sheet = 2000 wide) are in `source/draw.py`, `PINS`.
