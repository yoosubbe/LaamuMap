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

## To find out from the files
- Do the wards share a scale, an artboard or border lines? Then they may fit together with fewer points.
- Are the plot lines closed, and are the names live text?
