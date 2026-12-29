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
Nine, three for each ward, are marked in `1 Points to send.jpg`. Not from Google Maps: its platform terms (3.2.3 c) forbid making content from its map, and whether that covers single points is unclear. He stands at each spot and the app measures it, as for Fonadhoo. So the app must hold a second island first. Proposed to the main app chat on 28 December 2026: it builds that part, also needed for "Collect map data"; this chat prepares the drawings. Positions on the sheet (sheet = 2000 wide) are in `source/draw.py`, `PINS`.

## Ready for the build
In the project files, `gan-map/` (not here, this repository is public):
- `ready/<ward> clean.svg`: one for each ward, 5952.76 x 4209.45. `mapscan.js` reads 794, 766 and 369 areas and all names land in their area (439, 200 and 173, checked against the list). Words that may be names of people are left out, and so are sizes and numbers.
- `PRIVATE Gan names.xlsx`: the list for him to check. 180 pieces were read by eye. Six may be names of people and wait for his yes.
- `source/names.py` makes both, after `clean.py` and one run of `mapscan.js`.
- Sample of the islands screens, by the main app chat: `islands/islands-sample.png`. That chat builds when he writes "build Gan".

## His answer to the islands sample (28 December 2026)
"yes i like it, i can select a point in the map and give you the coordinates for that location from google map, an when i use the mapping point like i used in fonadhoo. gan map needs to update them accordingly. even when i upload a new island it should do that instead of asking here in chat"

So, for every island and every drawing, all inside the app and without a chat:
- He taps a spot on the drawing and sets it in one of two ways: measure it with the phone while standing there, or type the coordinates ("latitude, longitude" pasted in one field). Both kinds can be mixed.
- One point only moves the drawing, two also turn and resize it, a third shows a mistake. Adding, changing or removing a point moves the map again.
- A new island: add it, upload one or more drawings, set the points, use the map.
- Told him that points from Google Maps may not be allowed. The field takes coordinates from any source.
- Sample: project files, `gan-map/4 Set the points in the app.jpg`. He has not written "build" yet.
- Open: his Gan files were PDFs from CorelDRAW. The app reads only SVG. A PDF needs the work of `source/clean.py` and `names.py`.

## The causeway (28 December 2026)
"gan and fonadhoo are connected through a causeway, so i can drive in empty area (where there is no map drawing) you can do the drawing and connect them."

- "Collect map data" also works where there is no drawing, and can draw one road, not only a block.
- Both ends join the nearest road of each island. The line is made smooth, and he looks at it before saving.
- Fonadhoo and Gan must then be seen together, on one shared world, not as two maps that never meet. The road belongs to no single island.
- Directions go from a house on one island to a house on the other, over that road.
- It needs both islands in their right place first. Sample: project files, `gan-map/5 Drive between the islands.jpg` (the place of Gan and the road are invented).

**Corrected by him the same day:** "no it is not a causeway from gan to fonadhoo, let me show you some photos from google maps. its 4 island (Fonadhoo - Kahdhoo - Maandhoo - Gan)". So four islands in a row, joined by road. Kahdhoo and Maandhoo have no drawing yet: they are islands of their own that can begin with only the driven road. Sample 5 shows one long causeway and is wrong; a new one follows after his photos. The photos are only for understanding, nothing is traced from them.

## Kahdhoo and Maandhoo, from an open satellite picture (28 December 2026)
"i need you to draw a rough shape of kahdhoo and maandhoo but you can use the data when i drive with draw mode, do you have any idea how else i can improve the map?" His photo 1 marks the north tip of Fonadhoo, where the causeway starts.

- The shapes come from Sentinel-2 (10 m for one dot), not from Google. Its licence allows changing and sharing. The map must then say "Contains modified Copernicus Sentinel data 2025-2026" somewhere, such as in About.
- Project files, `gan-map/satellite/islands.geojson`: the coast of all four islands in latitude and longitude. The borders between Maandhoo, Kahdhoo and Gan are cut by hand where the land is narrow.
- Checked: his Fonadhoo drawing, laid on the picture with the place measured by phone, agrees to about one dot by eye.
- `satellite/wards-place.json`: a first place for the three Gan drawings, k and t as complex numbers on the dots of the picture (EPSG:32643, 10 m, top left 331480 east). Thundi fits by eye, Mathimaradhoo is some 10 to 20 m off in parts, Mukurimagu is not sure. His phone points must replace them.
- Sample: `gan-map/6 Four islands.jpg`. Sample 5 is removed, it was wrong.
- Ideas given to him: the real coast and reef on the map, trees and roads of the empty areas, driving for roads, names from people, places by category on the new islands.
- His spelling is Kahdhoo; Google and the airport write Kadhdhoo. To ask.

## Asked to build
To "Shall I build the islands and points first, then the driving, with ideas 1 and 2 included?" he answered "this looks good" (28 December 2026). A card with "Build" is posted; the app work starts with that tap.

- `satellite/reef.geojson`: the edge of the shallow reef around the four islands, cut straight where the picture ends.
- Picture dots to metres (EPSG:32643): east = 331480 + 10 x, north = 217270 - 10 y. In `wards-place.json` each ward has [k real, k imaginary, t real, t imaginary]: dot = k * sheet point + t, with the sheet of `ready/<ward> clean.svg`.
- Mukurimagu cannot be placed surely from the picture: several places fit about as well, up to 100 m or more apart. The one in the file keeps the stadium on the field and every plot on land. Measure this ward first.

## His new charts (28 December 2026): "use these charts when you draw"
Three PDFs again, saved that day. These are the main drawings now.
- Compared line by line with the first ones: every line is the same, to about 2 units of the sheet (under 1 m). The names are the same too. The scale did not change.
- Turned upright, a quarter turn (Mathimaradhoo 88.8 degrees), and cut to the drawing. New sheets: Thundi 3550.19 x 5866.25, Mathimaradhoo 3664.43 x 5857.05, Mukurimagu 2669.54 x 5755.20.
- Taken out by him: many block and cabinet numbers, one of the two names of one road in Thundi, and in Mukurimagu one Mosque and the Dhiraagu site. They are out of ours too.
- `ready/<ward> clean.svg`, `PRIVATE names.json`, the Excel list, `satellite/wards-place.json` and pictures 1, 2 and 3 are made again on the new sheets. `mapscan.js` reads 794, 766 and 368 areas. Sizes and positions written higher up in this note are of the first charts, and so are pictures 4 and 6.
- Upright is not yet exactly north: by the first fit to the satellite picture, Thundi still turns about 1 degree, Mathimaradhoo about 2, and Mukurimagu about 26 (that one is not sure). So the app must turn a drawing from its points, not only move it.
- Old and new PDFs: `source/first charts`, `source/new charts`. Scripts: `clean2.py`, `new.py`, `names2.py`, and `diff.py` for the comparison.

## Clearer islands, beaches and shores (28 December 2026)
"here is a much clear photo" (Google map pictures of Kahdhoo, Maandhoo and Gan), "this is a satelite view of google maps. now you can create a rought images of the beaches and shores etc", "but i want it to look like fonadhoo map". Not built. Waits for "build".

- Nothing is taken from Google. Sample: project files, `gan-map/7 Four islands in Fonadhoo style.jpg`, in the colours of `colors.js`: white roads, sand plots, thin grey lines, green along the beach, sand, two kinds of shallow water.
- OpenStreetMap has these islands: coast, 1096 pieces of road, many with names, airport, harbours, pitches, schools. Read from Overture Maps (release 2026-12-16.0, `source/ov.py`), which also has 3193 buildings from OpenStreetMap, Google Open Buildings and Microsoft, all ODbL there.
- Licence: "© OpenStreetMap" must be on the map, in a corner, and lead to the licence. It may fold away if the credit stays in About. The open part, and changes to it, must stay open under the ODbL if someone asks. Keep it as a layer of its own, apart from the houses, so that his own data does not become part of it. This is our reading, not legal advice.
- `gan-map/open-map/`: `shore.geojson` (land, deep, reef, beach, tree; all but land from Sentinel-2, 10 m for one dot), `roads`, `buildings`, `land-use`, `infrastructure`, `land`. Leave out names with the word that people must not see without signing in (rule in CLAUDE.md).
- Where his drawing is, his drawing is shown and the open roads and buildings are not.
- A better first place for the wards, `open-map/wards-place-from-roads.json`, same form as `satellite/wards-place.json`: Thundi agrees within about 5 m. Mukurimagu moves about 127 m; four landmarks that both maps have were about 100 to 115 m off and are now 7 to 25 m off. Mathimaradhoo does not fit in one piece: its parts are drawn at different places and are 30 to 60 m off, so it needs his points and then moving in parts.

## One clean land colour (28 December 2026)
On two pictures of Kahdhoo in 2.7.0, with circles around the grey buildings, the sand patches and the two greens: "can you clean this kind of color difference? make a clean single color, just like in fonadhoo, show me a sample", "not only kahdhoo, kahdhoo to gan". He chose A, with the green edge. Built in 2.8.0.

- Sample: project files, `gan-map/8 One clean land colour.jpg`, for Kahdhoo, Maandhoo and Gan. All land has the plot colour. Gone: buildings, both greens inside the land, pitches of the open map, sand patches inside the land, the white rim along the beach. Kept: roads, runway, harbours, beach, water, names, his own drawings.
- A has one even green edge along the beach (20 m, where trees stand), as Fonadhoo has. B has none.
- Data: `open-map/clean.geojson` (ground, sand, edge), made by `source/clean3.py`.

## The updated Gan map (29 December 2026)
One drawing of all of Gan (PDF, page 9071 x 3685). "here is an updated gan map use this and remove my old one, use the existing address if this doesn't have it. remove all the marks like the one i marked. use the compass to adjust it but fully don't depend on it, i will still mark the location later". "maybe keep those details on another layer, and the black dot with the numbers too. it could be helpful. don't show it to public. not even on my map view. keep it in a setting to allow it for admins". And with a circle around the shore road in the south: "i think there are extra lines here, make it go away and connect to the main road when theres data, i'll drive with map data on sometime". He chose "Build" on 29 December. It goes into the next update.

- Samples: project files, `gan-map/9 Updated Gan map.jpg` and `10 Shore road before and after.jpg`. Data for the app: `gan-map/ready-2/`, with a READ-ME.
- 3615 plots, 1672 with an address, 183 road names. 66 addresses are kept from the old drawings, because the new one has none there.
- Off the map: six compasses, coast lines, black dots, plot numbers, measurements, block labels. The last four are kept in `details.json` for the hidden layer: 603 plot numbers, 211 measurements, 176 block labels, 116 dots. Off for everyone, also him, until a setting turns it on. The server must not send it to anyone without the right.
- Shore road in the south: his lines ran in the water when the villages are in their right place. They are out, and the main road of the open map is there. His drives can correct it.
- Place: the compass gives the direction to about 2 degrees. After that every village is fitted to the open roads. The villages are drawn true to size, the empty land between them is not, so the sheet is bent a little. Streets in the villages are about 2 to 9 m off in most places; the new, not yet built areas cannot be checked.
- Old and new plots: of 1929 old plots 1595 have the same shape in the new drawing, most of them with the same address. The others are split, joined or a little changed (`pairs.json`). 65 have no new plot, three of them with an address.
- Some plots carry the name of a person. They stay off the map, and out of this repository, until he says so.
- Shore: Yoosuf wants the shore of the drawing where it has one. `ready-2/coast.json` has the drawn lines and one closed outline. The drawn shore is usually 14 to 28 m from the open map's shore. The open map still gives Thundi harbour, the north tip, the south end, the harbour walls at Mukurimagu and the main road south of the last houses, so its credit stays.
- "keep a list of converted names for users with rights so i can correct it manually" (29 December 2026). `names.json` and the roads in `gan.json` now say which English is converted from Dhivehi: 847 different place names and 180 road names. The app makes the list.

## Green along the shore of Gan (29 December 2026)
"and also update gan map to look like fonadhoo map, use my drawing create a green area around the island like i have in fonadhoo, but not harbor area. show me first". Yoosuf chose "Build, same width as Fonadhoo" on 29 December 2026. The main app chat builds it, in the version after 2.10.0.

- Samples: project files, `gan-map/11 Gan with green shore.jpg` and `12 Gan harbours without green.jpg`. Data: `ready-2/green.json`.
- The green of Fonadhoo is about 14 m wide, with a thin beach outside, and roads to the sea cut it. Gan gets the same, along the shore of his drawing. In the south-west and north, where the drawing has no shore, it follows the open map's.
- No green at Thundi harbour, Mukurimagu harbour, the jetty in the west and the two stone arms. About 87% of the shore gets green.
- Gan is much larger, so on a view of the whole island the green looks thinner than in Fonadhoo.

Then he wrote: "close the gaps, and still keep gan as partaly draft. open for improvements".

- Gaps, as I read it: breaks in the green that are not a harbour, and sand-coloured pieces in the middle of white roads. Both are closed in `ready-2/green.json` (`green` and `white`). Samples: `gan-map/11 Gan with green shore.jpg` (new) and `13 Gaps before and now.jpg`.
- At the sports field in Mukurimagu and at the narrow neck in the north the drawing leaves almost no room, so the green is thinner there and lies a few metres over the edge of the plot.
- Gan stays partly a draft: drives, mapping points and a later drawing may still change it, also the green and the white pieces.
- Built in 2.10.0: the green, the white pieces and the word "Draft" at Settings, Islands, Gan. The main app chat now corrects English names with another PDF from Yoosuf (ArcMap, December 2023). The drawing itself stays.

## Clean roads and round corners on Gan (29 December 2026)
"remove these kind of extra lines from gan map. it needs to update its drawings like other islands some wha, make the corner radius like all other maps for the roads in gan. and make an editing tool in the pannel." The editing tool belongs to another chat. Yoosuf wrote "build" on 29 December 2026. It is in 2.12.0, checked in the app by the main app chat. Drives still ask before they move a block on Gan: that question is not answered, and it is one switch in Settings, Islands.

- Extra lines are the road edges and second lines of the old drawing that lie on no plot. All are gone on the whole of Gan. Kept: lines between plots, football grounds, harbour walls.
- Corners of blocks have a radius of 3.5 m, as on the nine islands. Narrow pieces have less. Corners of the open land beside roads are round too.
- White roads reach the real road edge, without notches. Data: `ready-2/clean.json`. Samples: `gan-map/14 Gan clean roads.jpg` and `15 Gan clean, three wards.jpg`.
- All 3,615 plots keep their number. Only the large field "New Plots" became smaller, because streets with houses lay on top of it.

## Green strips on the main road of Gan (29 December 2026)
"green area infront of the houses in main road (sinaaee magu / boduthakurufaanu magu) are mising in gan. can you add those back as it was drawn in the map that i gave you".

- Four long strips along Sinaaee Magu, from the roundabout to the south, were never taken over from the drawing, because no plot lies there. Their edges were the "extra lines" of before. Two very thin pieces by the sports field and south of it were missing too.
- They are back in the shape of the drawing, about 47,000 m2, and lie on no plot. All green of the drawing was compared with the map: nothing else is missing.
- In the drawing the strip on the west side stops at the sports field in Mukurimagu.
- Data: `ready-2/clean-2.json`. Picture: `gan-map/16 Green on the main road.jpg`. It is in 2.16.0. The app keeps the white road whole below the strips, because it uses the white to know where land is.
