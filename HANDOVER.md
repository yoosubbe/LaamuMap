# Handover: LaamuMaps

Written 2 January 2027. Newest version: **2.33.0**, with Meter reading 1.14.0 and Cables 1.4.0 inside. The owner's data now runs in the container, at https://maps.laamu.mv.

Start here, then look in the folders:

| Folder | What is in it |
|---|---|
| `CLAUDE.md` | The short rules. Claude Code reads it by itself. |
| `main-app` | The main app: map, search, houses, people and rights, settings, updates |
| `modules/meter-reading`, `modules/cables` | The modules. Each has its own chat, version and update file |
| `module-kit` | The rules every module follows, an example, and the check |
| `data` | All 1,748 places with coordinates |
| `design` | Approved sample pictures, and screens of 1.9.0 |
| `tools` | Run it, make a release, refresh the places, change the update key |
| `tests` | Tests, and a list with invented houses |
| `history` | Every request in order, and all working notes |

---

# 1. What it is, what it should do, who uses it

A web map of the island Fonadhoo in Laamu Atoll, Maldives. It finds any house by its English or Dhivehi name, shows the way there, and helps staff read electricity and water meters each month. It runs on the owner's own server. No outside company stores the data.

- Address: https://fnd.laamu.mv through a Cloudflare tunnel, port 7080
- Server: first a Windows computer. Now also a Proxmox container: number 109, name LaamuMaps, Debian 13, `http://192.168.70.105:7080`

**Who uses it**

| Person | What they do |
|---|---|
| The public, no account | See the map, search, see names and categories, get directions, share a house. They can send requests if the owner turns that on. |
| Readers | Read the meters on their lists, with photo, number and location. Works without internet. |
| Checkers | Approve or correct readings, export to Excel |
| List assigners | Give each reader his houses |
| Editors | Names, categories, joined places, doors, requests |
| Owner (all rights, all islands) | Everything, also people, settings and updates |

**What it does now**

- **Map:** his own drawing with smooth movement, zoom, turning with two fingers, and layers (My map, Google, Both, underground lines)
- **Search** in English and Dhivehi, category filters, a small window beside a tapped house
- **Location:** blue dot, direction beam, map that follows and turns, Show direction along the roads with turn-by-turn
- **Requests** from people: wrong name, wrong place, door, closed road, photos, and a 6-digit number to follow them
- **Meters:** several per house, monthly readings, bill amount in MVR, history, missing months, approval
- **Lists:** given lists, own lists, named lists from paper, taken-over lists
- **Pre-reading list** from Excel or a photo, with a page to check it
- **Houses:** all houses with meters, filter All / Assigned / Not assigned, put them on the map with a pin
- **House photos,** opening hours of shops, underground lines
- **Administration:** people and rights, categories, details, map file with versions, settings, history, updates, move to another server

---

# 2. Decisions

## How we work
- New wishes are written down and shown as a sample picture. **Nothing is built until he writes "build".**
- An update is one ZIP that he uploads in the app: Settings, Update the app.
- Replies are short, plain and easy to read on a phone.

## The map
- It must look like his SVG: his own lines, each in its place. Since 2.2.0 with the soft map colours he chose ("A: soft lines"), not a white background. The default view is always his drawing, never Google.
- No block numbers anywhere. Old values stay in the database, unseen.
- The smallest zoom shows the whole island, not smaller.
- Many small areas can be joined into one place, such as the football ground. Tapping anywhere inside opens it. It can be split again.
- A house keeps its number (p0001 and so on), so shared links keep working. New drawings are matched to the old plots.
- Underground lines are drawn on the map or come from SVG layers named Electricity, Fiber, Water and Sewerage. Their details are typed in the app. Sample lines are never public.

## Privacy
- The public never sees owners, details, contact numbers, meters, readings, bills or photos of homes. There is also no hint that they exist.
- Never "council" or "meter reading" in anything seen without signing in.
- The door of a house is not shown to the public. It is only used for directions: the server gives a stop point on the right side of the plot, not the door.
- A person's own location stays on the phone. Only a meter reading stores a location.
- Shops can show hours and phone to the public, only if switched on for that shop. Never houses.

## Rights
His words (29 December 2026): "even with a map finalized, never show any other house details like owner name, contact etc. make a tick mark in settings for which should be available for wihch people, let me make some user groups and then set their location of the rights, for an example, fonadhoo meter reading people can never see any details of gan or any other island", then "build". Before 2.13.0 rights were per person only.
- **He makes the groups.** A group has a name, islands (or "All islands", also later ones), ticks and people. There are no ready-made groups. A person can be in several. A tick counts only on the islands of its own group; two groups are never mixed.
- On an island without a tick a signed-in person gets exactly the answer of the public. No switch opens owners, contacts, details, meters, readings, bills, house photos or lines that are not public for people who are not signed in.
- People in no group keep their own rights on all islands ("No group"). The first group ends the own rights, and the page shows what is kept and lost before Save. Leaving the last group leaves only the public map; the old rights do not come back.
- Nobody gives a tick, or an island, that they do not have. One account always keeps all rights on all islands.
- Main app: `owner`, `contacts`, `details` (the other boxes), `seephotos`, `edit`, `import`, `photos`, `addphotos`, `map`, `mapsvg`, `history`, and only for all islands together `people`, `fields`, `settings`. Meter reading: `meters`, `addmeters`, `meter-reading.edit`, `meter-reading.move`, `meter-reading.delete`, `read`, `check`, `assign`, `meter-reading.all`, `prelist`. Cables: `seelines`, `lines`. A new module brings its own in `module.json`.
- Some rights need another one: `addmeters`, `read`, `check`, `assign` and the four `meter-reading.` rights need `meters`; `import` needs `owner`, `contacts`, `details`; `photos` and `addphotos` need `seephotos`; `lines` needs `seelines`.
- Names (`edit`) and meters (`addmeters`) are separate modes and separate rights.
- A new right always reaches the accounts and the groups with all islands that had every right.

## Location
- Everyone who uses the map must allow location. There is a switch in Settings, Public map, to turn this rule off.
- People who sign in can pause their location for a while. The public cannot.
- The round pin button: first tap goes to my dot and follows me, second tap turns the map with the phone, third tap stops.
- The map was placed on the world by standing at corners with a phone, without Google.

## Meter reading
- One reading per meter per month, with a photo, the number, the location and the time.
- Lower than last time, much higher than usual (3 times the average), no location, far from the house, or a second reading: it goes to checking.
- A reader can fix his own number in the same month until someone has checked it. The first number is kept.
- A previous reading or a missing month counts only after someone approves it. Nobody approves his own, unless he is the only one who can. Last readings from an uploaded list count at once if the person who uploads may check readings.
- Amounts are estimates. The monthly fee is counted once per house.
- Reader lists: "given" (only the assigner changes it) and "own" (only the reader changes it). Both can hold the same house.

## The pre-reading list (his own explanation)
- **Sub** is the subscription number of a meter. Every meter has a Sub and a meter number.
- **Address** is the house name with a 7-digit contact number. `(1.PH)` or `(3.PH)` means electricity. No PH means water.
- A name repeated with 2, 3 and so on means the house has that many meters.
- **Type:** D is Domestic, B and BS are Business, G is Government. The original code is kept for the export.
- **Pre Reading Date** such as 20-11-20 has a cut-off year. It means 20 November 2026.
- **Pre Reading** is the last reading. Water has 4 decimals.
- The name on top is the reader it belongs to. If someone else uploads it: "This is not your list", then Add it anyway or Cancel. The first person keeps his list. A reading counts on both.
- Uploading again updates and never doubles. House names are not repeated in the Houses page.
- A reader without the right to add meters can only add known meters. New ones wait in Houses for someone with the right.
- Photos are read on the owner's own server. A person always checks.

## Things he said no to, or that were changed
| Idea | His answer |
|---|---|
| Purple theme | No. "not purple" |
| Other themes: Ocean blue, Lagoon, Black, Navy, Sky, Orange, Coral red, Olive | Not chosen. Slate was |
| Ready-made groups of rights (viewer, editor and so on) | No. Since 2.13.0 he makes his own groups |
| Block numbers | Remove them |
| Dark mode bar at the bottom of the map | Moved to the side panel |
| Large plus and minus buttons on phones | Removed; two fingers zoom |
| Rotation button on phones | "the rotation icon can disappear on mobile" |
| Reading colours outside Read mode | No |
| "Not now" on the location question | Replaced: everyone allows location |
| Setting the location on a normal page | "too difficult", so it became the mode Set location |
| Words about council or meter reading in public | Never |
| Showing doors to the public | No |
| The target icon on the location button | Keep the pin |
| One web address for each island | No, one address with a way to change the island, later |
| Saved places and QR codes | "8 and 7 later" |
| Building at once | "do not build yet", wait for "build" |

---

# 3. The design

## Colours
| Use | Value |
|---|---|
| Theme, Slate | `#435d70` |
| Dark slate for text on light buttons | `#324756` |
| Light slate | `#e8eef2` |
| Text | `#17212a` |
| Quiet text | `#44535e` |
| Lines between rows | `#e4e9ec`, `#17212a1a` |
| Main button and chosen items | gradient 160deg `#5d7d93e8` to `#3a5264ee` |
| Glass tiles and cards | gradient 160deg `#ffffffb8` to `#ffffff66`, light inner edge, soft shadow |
| Bars and panels | white, 82 to 58 % see-through, blur 20 px, saturation 170 % |
| Good / Done | `#d8f2e5` with text `#0b5a3e` |
| Warning | `#fff0c4` with text `#5e3d00` |
| Error | `#ffdfda`, buttons and pins `#b3261e` |
| My location dot | `#0b6fd6` |
| Electricity icon | `#fff0c4` with `#7a4f00` |
| Water icon | `#dcebff` with `#0b4fa8` |
| Green areas in the drawing | `#166b36`, outline `#231f20` |

Categories (can be changed in the app):

| No. | Category | Colour | Icon |
|---|---|---|---|
| 1 | House | `#fff3d6` | home |
| 2 | Government office | `#cfe0ff` | gov |
| 3 | Mosque | `#bfebdd` | mosque |
| 4 | School | `#ffd9b0` | school |
| 5 | Health | `#ffc9cf` | health |
| 6 | Shop or business | `#e3d2fa` | shop |
| 7 | Sports or park | `#d3edb0` | ball |
| 8 | Landmark | `#ffe27a` | star |
| 9 | Utility | `#cbd5dc` | bolt |
| 10 | Graveyard | `#d9d0c4` | leaf |
| 11 | Empty land | `#ffffff` | empty |

Reading colours, only in Read mode, changed in the app: done `#a9e3c6`, partly `#ffd873`, to read `#ffffff` (shown `#c9deec` when a list is on). Check mode: `#ffb4a8`. Meters mode: has a meter `#c9deec`, no meter `#fff3d6`.

Underground lines: electricity `#d92d20` solid, fiber `#e07b00` dashes, water `#0b6fd6` solid, sewerage `#7a4a21` long dashes.

## Fonts
- **Figtree** for English (`figtree.woff2`), one file with all weights
- **Faruma** for Dhivehi (`faruma.woff2`), one weight, no false bold. Notice in `code/licenses-app/faruma.txt`. No written free licence was found; the owner was told.
- **Noto Sans Thaana** if Faruma is missing a letter (`thaana.woff2`)
- `code/app/fonts` holds the same two as .ttf for pictures drawn on the server
- Each person chooses a text size: Small, Normal, Large, Extra large. Default is Small on phones and Normal on computers. Typed text stays at least 16 px, so iPhones do not zoom.

## Icons
All icons are own line drawings in `code/app/public/ui.js`, in the list `I`: 24 x 24, line 1.9, round ends. No icon library. The app icon is `icon.svg`: a map with a pin on slate.

## Layout
Since 2.10.0 (sample "Pictures 1 to 6", he tapped "Build it"):

**Phone (under 900 px wide)**
- The map fills the screen. At the top the island and the account, under it the chips of categories. At the bottom one bar: the menu, the search, the location button. Layers and whole island are round buttons above it.
- The menu comes from the bottom: big buttons in groups, one group for each module with its own colour (`tone`). "Show what each button does" adds the small lines. Work that waits ("14 of 43") is a card on the map and in the menu (hook `work`).
- A mode has its name with a cross at the top. Reading: a bar at the top, low cards at the bottom.
- The compass button is in My settings.

**Computer (900 px and wider)**
- One bar across the top: Map, each module and Main app, the search, what waits (names, requests, photos, with their numbers), the island, and the person. A group opens its buttons in a column at the left, which stays open while someone works. Visitors have Map, Share, Terms, the island and Sign in in the bar.
- A list (`#pan`) is on the left under the bar, a house on the right, Categories at the right under the bar, plus, minus, turn and layers at the bottom right. Pages stand in the middle.

**For everyone**
- Touch targets are about 40 px or more. Works with the keyboard and screen readers.
- Respects reduced motion and reduced transparency. Weak phones get no blur.
- The program is saved on the phone. The map and the month's readings also open without internet for readers.

Pictures: `design/approved-samples` (approved before building) and `design/current-screens` (1.9.0 with invented houses).

---

# 4. Places and data

## Files
- `data/places.csv`: **all 1,748 areas**. Number, English name, Dhivehi name, category, plot number, joined place, centre, latitude and longitude, size, and every corner. Opens in Excel.
- `data/places.geojson`: the same with outlines, for map programs
- `code/app/map2.json`, `map3.json`, `map4.json`: the drawing as the program uses it

## Important: names added later
These files hold the names from **his drawing**: 152 of the 1,748 areas have one. All 152 are English; the drawing has no Dhivehi names. Names, Dhivehi names and categories that were typed in the app later are only on his server. To get them all:

```
node tools/refresh_places.mjs https://fnd.laamu.mv/api/map
```

It writes the three files again from the live map. It gets only what the public can see. If the address does not open from where you work, open it in a browser, save the page as `map.json` and give that file instead of the address. The public map must be switched on.

Seen on the live map today, not in the drawing:

| No. | Joined place | Dhivehi | Category |
|---|---|---|---|
| p1803 | Football ground | none | Sports or park |
| p1804 | Medhu Avashu futsal court | މެދުއަވަށު ފުޓްސަލް | none (area p1802 belongs to it) |

## Coordinates
The drawing is 10343.82 x 9466.92 units; x goes right, y goes down. One unit is about 0.451 m. The drawing is turned about 47 degrees from north. The position on the world, read from the live map on 27 December 2026:

```
a  = 0.0000019379215558425204
b  = -0.000002120250745873672
tx = 180.246464880339
ty = 126.69601611648811

X = a*x - b*y + tx        Y = b*x + a*y + ty
longitude = X / 256 * 360 - 180
latitude  = atan(sinh(pi * (1 - 2*Y/256))) * 180 / pi
```

It was measured with a phone, so a point can be some metres off. The code is in `code/app/public/geo.js`.

## All 152 names from the drawing
| No. | Name | Category | x, y in the drawing | Latitude, longitude |
|---|---|---|---|---|
| p0868 | Aaru | none | 7603.6, 5529.2 | 1.841013, 73.508798 |
| p0500 | Aavehi | none | 2312.8, 5145.9 | 1.826290, 73.493237 |
| p0466 | Aidi villa | none | 2523.1, 5344.0 | 1.826378, 73.494401 |
| p0904 | Ali | none | 1952.8, 5334.9 | 1.824703, 73.492820 |
| p1197 | Alihandhuvaru | none | 2515.8, 5173.9 | 1.826819, 73.493874 |
| p0468 | Amina manzil | none | 2570.1, 5353.5 | 1.826492, 73.494557 |
| p0846 | Amsi | none | 7498.3, 5501.5 | 1.840775, 73.508429 |
| p0869 | Arolhimaage | none | 7643.8, 5495.9 | 1.841224, 73.508809 |
| p0899 | Autumn | none | 2007.2, 5261.0 | 1.825066, 73.492747 |
| p0897 | autumn Villa | none | 1966.2, 5254.0 | 1.824963, 73.492615 |
| p0931 | Basaa | none | 2041.5, 5666.6 | 1.824063, 73.494050 |
| p0946 | Beach rose | none | 1858.4, 5637.3 | 1.823598, 73.493464 |
| p0855 | Bimha | none | 2075.1, 5220.5 | 1.825379, 73.492812 |
| p0893 | Binaa | none | 2019.9, 5179.2 | 1.825327, 73.492538 |
| p1564 | Bloom | none | 7541.1, 5531.2 | 1.840821, 73.508634 |
| p0546 | Blue House | none | 2266.5, 5582.1 | 1.824964, 73.494411 |
| p0862 | Blue Ocean | none | 2067.4, 5270.8 | 1.825219, 73.492941 |
| p1551 | BlueMoon | none | 7462.0, 5616.4 | 1.840354, 73.508673 |
| p1550 | Bonthi | none | 7460.6, 5584.8 | 1.840436, 73.508575 |
| p0852 | Brightnine | none | 2135.9, 5115.5 | 1.825846, 73.492664 |
| p0516 | Chiliyage | none | 2294.7, 5461.6 | 1.825376, 73.494129 |
| p1566 | Day Light | none | 7545.1, 5612.9 | 1.840611, 73.508889 |
| p0874 | Dhilbahaarumaage | none | 7728.1, 5524.1 | 1.841398, 73.509123 |
| p0875 | Dhoores Villa | none | 7768.3, 5491.1 | 1.841608, 73.509134 |
| p0945 | Dhunthari | none | 1960.3, 5536.3 | 1.824177, 73.493440 |
| p0859 | Dimond | none | 2157.0, 5234.3 | 1.825585, 73.493076 |
| p0841 | Dolphin | none | 7375.2, 5538.0 | 1.840308, 73.508202 |
| p0850 | Dream House | none | 2095.0, 5108.8 | 1.825742, 73.492533 |
| p0935 | Dream Palace | none | 1887.4, 5470.3 | 1.824139, 73.493045 |
| p1534 | Etheredhoo | none | 7379.1, 5619.7 | 1.840098, 73.508457 |
| p0847 | Everest | none | 7499.6, 5533.0 | 1.840693, 73.508526 |
| p0879 | Evergreen | none | 2094.8, 5358.5 | 1.825061, 73.493277 |
| p0888 | Fahiali | none | 1932.6, 5196.7 | 1.825019, 73.492353 |
| p1556 | Fahidhoo | none | 7502.3, 5583.2 | 1.840564, 73.508683 |
| p0944 | Fahinoor | none | 1955.0, 5567.6 | 1.824075, 73.493519 |
| p0906 | Fahloamaage | none | 1993.8, 5341.9 | 1.824806, 73.492952 |
| p0867 | Faskuri | none | 7602.4, 5497.6 | 1.841096, 73.508701 |
| p0843 | Fehi Koka | none | 7416.5, 5536.4 | 1.840436, 73.508310 |
| p0900 | Fehinala | none | 1906.4, 5359.5 | 1.824497, 73.492767 |
| p0436 | Feliz | none | 7043.2, 5524.0 | 1.839357, 73.507256 |
| p0486 | fenziyaruge | none | 2425.3, 5337.8 | 1.826103, 73.494116 |
| p0507 | Finfenmage | none | 2249.7, 5350.7 | 1.825544, 73.493676 |
| p1181 | Firozuge | none | 2317.0, 5395.8 | 1.825622, 73.493994 |
| p1178 | Firozuvilla | none | 2293.7, 5393.5 | 1.825559, 73.493923 |
| p0898 | Fisherman | none | 2001.8, 5292.4 | 1.824964, 73.492826 |
| p0857 | Fithuroanumaage | none | 2116.1, 5227.5 | 1.825482, 73.492944 |
| p0840 | Fiyanoomage | none | 7373.9, 5506.4 | 1.840391, 73.508105 |
| p0488 | Gasdhoshuge | none | 2399.8, 5272.2 | 1.826205, 73.493851 |
| p0483 | Gavahirumage | none | 2378.0, 5324.7 | 1.825998, 73.493948 |
| p1183 | Golden Pearl | none | 2323.5, 5591.5 | 1.825108, 73.494595 |
| p0584 | Golden Rose | none | 6500.7, 5667.5 | 1.837350, 73.506205 |
| p0880 | Goldrose | none | 2135.6, 5365.5 | 1.825164, 73.493409 |
| p0831 | Good Look | none | 7608.5, 5610.7 | 1.840806, 73.509055 |
| p0911 | Grave Yard | Graveyard | 6754.9, 5753.7 | 1.837872, 73.507155 |
| p0844 | Green Night | none | 7456.6, 5503.1 | 1.840646, 73.508320 |
| p0890 | Greengarden | none | 1973.6, 5203.6 | 1.825122, 73.492485 |
| p0513 | Handhuvari Gulshan | none | 2231.9, 5510.1 | 1.825057, 73.494103 |
| p0515 | Handhuvari naaz | none | 2282.3, 5516.9 | 1.825189, 73.494260 |
| p0477 | Havirinaz | none | 2338.4, 5520.8 | 1.825346, 73.494424 |
| p0886 | Heveli | none | 2029.0, 5129.2 | 1.825490, 73.492414 |
| p0489 | Hiron | none | 2407.1, 5167.8 | 1.826511, 73.493559 |
| p1188 | Hiroshima | none | 2380.6, 5600.0 | 1.825255, 73.494776 |
| p0860 | Hiya | none | 2162.4, 5202.9 | 1.825687, 73.492997 |
| p0883 | Hiyaali | none | 1987.9, 5122.6 | 1.825386, 73.492282 |
| p0927 | Holiday | none | 2097.7, 5589.8 | 1.824440, 73.493974 |
| p0853 | Hudhuveli | none | 2171.6, 5153.7 | 1.825848, 73.492875 |
| p0926 | Hunnymoon | none | 2062.0, 5551.5 | 1.824438, 73.493763 |
| p0832 | Ice Blue | none | 7648.5, 5577.4 | 1.841016, 73.509064 |
| p0895 | Ihaa | none | 1925.1, 5247.2 | 1.824859, 73.492483 |
| p0864 | Ilaa | none | 2108.4, 5277.6 | 1.825322, 73.493073 |
| p0896 | Iramaage | none | 1960.8, 5285.5 | 1.824861, 73.492694 |
| p1514 | Iris | none | 6954.1, 5527.5 | 1.839082, 73.507023 |
| p0497 | Irudheymage | none | 2276.3, 5262.6 | 1.825864, 73.493486 |
| p0509 | Isthafage | none | 2261.3, 5309.1 | 1.825692, 73.493583 |
| p0889 | Ithaa | none | 1937.9, 5165.3 | 1.825120, 73.492273 |
| p1180 | Kandholhumage | none | 2315.0, 5352.8 | 1.825733, 73.493860 |
| p0506 | Kashimage | none | 2244.9, 5398.7 | 1.825400, 73.493806 |
| p1165 | Kuri | none | 1878.2, 5522.6 | 1.823969, 73.493176 |
| p0529 | Kurigamu gaburusthan | Graveyard | 2532.6, 5254.5 | 1.826650, 73.494160 |
| p0877 | Kurunees | none | 2053.5, 5351.7 | 1.824957, 73.493144 |
| p1160 | Latha’a | none | 1863.6, 5605.8 | 1.823699, 73.493384 |
| p0836 | Leef | none | 7731.6, 5574.1 | 1.841272, 73.509281 |
| p0839 | Light Corner | none | 7774.5, 5603.8 | 1.841319, 73.509487 |
| p0863 | Light star | none | 2103.0, 5309.1 | 1.825221, 73.493152 |
| p0830 | Lilac | none | 7607.2, 5579.1 | 1.840888, 73.508957 |
| p0936 | Lilystar | none | 1892.7, 5438.9 | 1.824240, 73.492966 |
| p0496 | LInk house | none | 2254.0, 5131.4 | 1.826154, 73.493034 |
| p0854 | Liyo | none | 2177.0, 5122.5 | 1.825949, 73.492797 |
| p0480 | Lunbomage | none | 2396.3, 5466.9 | 1.825665, 73.494422 |
| p0837 | Marine House | none | 7732.9, 5605.6 | 1.841190, 73.509379 |
| p0463 | Masgidhul Falah | Mosque | 2463.6, 5394.5 | 1.826062, 73.494389 |
| p1201 | Masgidhul Furgan | Mosque | 2567.0, 5400.3 | 1.826355, 73.494688 |
| p0881 | Mazaa | none | 1947.1, 5115.6 | 1.825283, 73.492150 |
| p0948 | Meroot | none | 1904.5, 5612.7 | 1.823802, 73.493516 |
| p0884 | meyla | none | 1993.3, 5091.1 | 1.825487, 73.492203 |
| p0514 | Minaazu | none | 2242.2, 5457.5 | 1.825231, 73.493974 |
| p1508 | Moon Light | none | 6851.1, 5530.9 | 1.838766, 73.506753 |
| p0870 | Morning House | none | 7645.1, 5527.6 | 1.841141, 73.508906 |
| p1028 | Mosque | Mosque | 2077.5, 5470.9 | 1.824704, 73.493565 |
| p1559 | Mosque | Mosque | 7515.9, 5425.5 | 1.841034, 73.508250 |
| p1187 | Nagazaki | none | 2357.7, 5596.7 | 1.825196, 73.494703 |
| p0467 | Nasam | none | 2568.4, 5369.6 | 1.826442, 73.494601 |
| p0891 | Newmoon | none | 1978.9, 5172.2 | 1.825223, 73.492406 |
| p1533 | Nivash | none | 7377.9, 5588.2 | 1.840180, 73.508359 |
| p0539 | Noohiri | none | 2179.4, 5569.3 | 1.824739, 73.494136 |
| p0928 | Noor | none | 2103.0, 5558.5 | 1.824541, 73.493896 |
| p0838 | Noorani | none | 7773.1, 5572.6 | 1.841400, 73.509390 |
| p0484 | Nooranige | none | 2412.2, 5386.5 | 1.825931, 73.494226 |
| p0778 | Normal | none | 6889.8, 5670.7 | 1.838501, 73.507275 |
| p0779 | Oak Land | none | 6922.6, 5628.1 | 1.838714, 73.507237 |
| p0892 | pedition | none | 2014.7, 5210.4 | 1.825226, 73.492617 |
| p0490 | Penzimage | none | 2434.6, 5265.8 | 1.826327, 73.493927 |
| p1779 | Play Ground | Sports or park | 7623.3, 5385.1 | 1.841464, 73.508422 |
| p0464 | Pre school 1 | School | 2473.0, 5341.9 | 1.826234, 73.494258 |
| p0465 | Ran koka | none | 2513.3, 5395.6 | 1.826208, 73.494528 |
| p0481 | Ran koka | none | 2363.4, 5397.0 | 1.825757, 73.494124 |
| p0430 | Ran Thari | none | 6884.6, 5571.9 | 1.838754, 73.506966 |
| p0894 | Redbee | none | 1919.9, 5278.7 | 1.824758, 73.492562 |
| p0849 | Redstar | none | 2089.6, 5140.0 | 1.825641, 73.492611 |
| p0937 | Reedhoomage | none | 1928.4, 5477.2 | 1.824242, 73.493177 |
| p0901 | Reehushabaa | none | 1911.8, 5328.2 | 1.824599, 73.492688 |
| p0834 | Reem | none | 7690.0, 5575.7 | 1.841144, 73.509173 |
| p0856 | Rihi | none | 2080.3, 5189.2 | 1.825479, 73.492733 |
| p0777 | Roadhi | none | 6887.8, 5629.5 | 1.838607, 73.507147 |
| p0861 | Rome | none | 2062.1, 5302.2 | 1.825117, 73.493020 |
| p0873 | Roof | none | 7726.8, 5492.6 | 1.841480, 73.509025 |
| p0858 | Rooh | none | 2121.5, 5196.0 | 1.825584, 73.492865 |
| p0871 | Rose | none | 7685.1, 5494.2 | 1.841351, 73.508916 |
| p1565 | Roshan | none | 7543.9, 5581.7 | 1.840692, 73.508792 |
| p0905 | Ruhun | none | 1988.6, 5373.3 | 1.824704, 73.493032 |
| p0865 | Sepal | none | 2144.0, 5315.9 | 1.825324, 73.493284 |
| p0872 | Snow | none | 7686.5, 5525.8 | 1.841269, 73.509014 |
| p0491 | Snow white | none | 2450.2, 5183.2 | 1.826598, 73.493723 |
| p0848 | Sun Light | none | 7539.8, 5499.9 | 1.840903, 73.508537 |
| p0933 | Sunrize | none | 2082.4, 5673.4 | 1.824167, 73.494182 |
| p0887 | Sunset | none | 2034.4, 5097.9 | 1.825591, 73.492335 |
| p0903 | Thari | none | 1947.4, 5366.5 | 1.824601, 73.492899 |
| p0882 | Tharividhaage | none | 1952.4, 5084.3 | 1.825384, 73.492071 |
| p0833 | Theme | none | 7649.9, 5609.1 | 1.840934, 73.509163 |
| p0498 | Thuthiyage | none | 2289.9, 5223.1 | 1.826012, 73.493405 |
| p0842 | Town | none | 7415.2, 5504.7 | 1.840518, 73.508212 |
| p0866 | Ufaa | none | 2149.4, 5284.6 | 1.825426, 73.493205 |
| p0943 | Vaareyvilla | none | 1919.2, 5529.3 | 1.824073, 73.493308 |
| p1186 | Vaigeheyge | none | 2341.3, 5241.0 | 1.826116, 73.493598 |
| p0876 | Vathan | none | 7769.6, 5522.3 | 1.841527, 73.509230 |
| p1184 | Vesnooge | none | 2325.2, 5310.7 | 1.825878, 73.493762 |
| p0851 | Villa | none | 2130.5, 5147.0 | 1.825744, 73.492744 |
| p0479 | Vinares | none | 2383.5, 5527.4 | 1.825462, 73.494567 |
| p0478 | Violet villa | none | 2351.1, 5463.3 | 1.825540, 73.494288 |
| p0482 | Violet villa | none | 2370.8, 5361.9 | 1.825875, 73.494039 |
| p0835 | Vision | none | 7691.3, 5607.3 | 1.841062, 73.509270 |
| p0499 | zindhagi | none | 2300.4, 5184.4 | 1.826148, 73.493318 |

---

# 5. Where the map and the data came from

- **The map:** the owner's own land use plan, `Fonadhoo_LUP_copy.ai` and `Fonadhoo_LUP_copy.svg`. The areas were found from its visible lines, and the names from its text (`main-app/app/mapscan.js` does this for every new SVG).
- **Categories:** set only where the name says it (mosque, pre school, play ground, grave yard). Nothing was guessed.
- **Position on the world:** the owner's phone, standing at corners.
- **Electricity prices:** from an electricity bill he sent. For 30 days, growing with the days:

| Units | MVR per kWh |
|---|---|
| 0 to 100 | 1.25 |
| 101 to 400 | 1.50 |
| 401 to 500 | 2.66 |
| 501 to 600 | 3.20 |
| above 600 | not known |

  Less a discount of 0.12 per kWh, plus a fixed monthly fee of 150.00. The late fine is not counted. Checked against the bill and it matched. The prices are for a house (tariff D) from another island and can be changed in Settings.
- **Meters, last readings and contact numbers:** from the utility's printed pre-reading lists that he uploads. They are only on his server.
- **Google Maps** is only an optional layer with his own key. No data was taken from it.
- **Photo reader:** PP-OCRv3 models and ONNX Runtime, see `modules/meter-reading/ocr/NOTICE.txt`.

---

# 6. The code

Plain JavaScript, no framework, no build step. Outside libraries come with `npm ci`.

| Folder | What it does |
|---|---|
| `main-app/app` | The server: `start.mjs` starts it, `server.js` holds sign-in, houses and people, `modules.js` and `manifest.js` find and connect the modules, `updates.js` installs updates, `houses.js` moves and joins houses, `move.js` moves to another server, `islands.js` holds the islands, their drawings and points, `001.sql` to `013.sql` are the database |
| `main-app/app/public` | The screens: `app.js` (map screen, modes, menu), `map.js` (draws), `ui.js` (buttons, pages), `mods.js` (opens modules), `kit.js` (what modules may use), `people.js`, `settings.js`, `mapfile.js`, `pages.js`, `layers.js`, `pop.js`, `ask.js`, `way.js`, `road.js`, `where.js`, `turn.js`, `place.js`, `sw.js` (keeps the app on the phone) |
| `modules/meter-reading` | Meters, readings, lists, the paper list, photo reading (`ocr/`) |
| `modules/cables` | Underground lines |
| `module-kit` | `KIT.md` is the whole contract between the main app and the modules |

The addresses of the server are in the code: search for `on('GET'`, `on('POST'` and `on('PUT'`. The third word is the right.

## How it runs
- `launch.mjs` starts the right version, saves a copy of the database before an update, and goes back if the new version does not start. Updates never replace this file.
- **Container:** program in `/opt/laamumap`, data in `/var/lib/laamumap`, updates in `/var/lib/laamumap/updates/VERSION`, module updates in `/var/lib/laamumap/modules/ID/VERSION`, service `laamumap`. Commands: `laamumap status`, `restart`, `log`, `reset-admin`, `switch`.
- **Windows:** program in `%LOCALAPPDATA%\Programs\FonadhooMap`, data in `%LOCALAPPDATA%\FonadhooMap`.
- A module update that does not start goes back by itself, with the database as it was.
- The old names stay where data, phones or 1.9.0 depend on them: app id `fonadhoo-map`, the phone database `fonadhoo`, the folders above.

## Updates
- **With a file:** Settings, Updates. From another computer the file must be signed with the secret key that belongs to `main-app/app/update.pub`.
- **From GitHub:** a private repository with `updates.json` and the ZIP files. `node tools/publish.mjs <folder> <zip> "What is new"` puts a finished file there. The owner connects it once in Settings, Updates, with a read-only key that he types only there. The app looks once a day and installs only after he types his password.
- The updates repository is `yoosubbe/LaamuMaps-Updates` (private, branch `main`). 2.9.0 is in it, also Meter reading 1.8.0 and Cables 1.2.0 as updates of their own.
- The owner chose "Trust my private GitHub" on 27 December 2026: an update from there does not need the signature, so `GITHUB_NEEDS_KEY` in `updates.js` stays `false`. A file uploaded from another computer still needs it.
- **From 1.9.0 to 2.0.0:** the key of 1.9.0 is gone. `tools/first-update.sh` runs once on the container and lets the running map accept the new key. Then the ZIP goes in as usual.

---

# 7. What is finished, what is not working, what is left

## Finished
| Version | What came |
|---|---|
| 1.0 to 1.1.1 | Map, search, database, Windows installer, updates, internet access, his own lines |
| 1.2.0 | Rights per person, readings, joined places, public map, side panel, modes, categories |
| 1.3.0 | Slate theme, compact phones |
| 1.4.0 | Google layers, lists, bill, history, missing readings, text size, photos, underground lines, glass look, Faruma |
| 1.5.0 | Small window, corrections, location without Google |
| 1.6.0 | Set location mode, everyone allows location, safe phone updates |
| 1.7.0 | Direction, turning, Show direction |
| 1.7.1 | Container version and move |
| 1.8.0 | Names and Meters apart, own lists, fixing readings, all requests, doors, closed roads, shops, follow |
| 1.9.0 | Pre-reading list, Houses, not your list, named lists, 4 decimals |
| 2.0.0 | LaamuMaps: main app, Meter reading and Cables apart, module kit, updates from GitHub, new glass look with one menu |
| 2.0.1 | Moving to a server that still holds an older copy of the map works. That copy is put aside in `before-move-...`, and comes back if the move fails |
| 2.1.0 | Businesses in a house. Road names. Names from his PDF, which only fill what is empty. Split a block. Same name: merge and undo. Contact numbers on the meters (Meter reading 1.2.0). Module kit 1.1.0: a list beside the map for a mode |
| 2.2.0 | "View" the same for everyone, small window on phones, opens closer in. Soft map colours, changed in Settings. House marks: lived in, under construction, empty plot. The map as an SVG with layers. Module kit 1.2.0. |
| 2.2.1 | One tap on the location button: the map follows and turns with you. Meter reading 1.5.0 and Cables 1.2.0 inside |
| 2.3.0 | A small line under each name in the menu, and Settings, Menu names. "Names" is "House details". New rights of a module now always reach the admins. Module kit 1.3.0. Meter reading 1.8.0 and Cables 1.2.1 inside |
| 2.3.1 | An iPhone no longer asks for motion: the map turns the way someone moves, and a button turns on the compass |
| 2.4.0 | First test: Collect map data. Drive around a block and the app draws it, beside the map |
| 2.5.0 | Several islands on one map: Fonadhoo, Kahdhoo, Maandhoo, Gan. Add an island, upload its drawings, set points by phone or by typing. Real beach and reef. Module kit 1.4.0. Meter reading 1.8.1 inside |
| 2.6.0 | Drive to draw the road between the islands, directions over it, checks where a map is, and drives that correct the map in small steps. Module kit 1.4.1 (text only). Cables 1.2.2 inside |
| 2.7.0 | Beaches, reef, trees, roads, houses, harbours and the airport of all four islands, from open maps. Better first places for the wards of Gan |
| 2.7.1 | The causeways between the islands, and drives that give a driven road and the causeway a better shape. Roads no longer vanish when zooming in |
| 2.8.0 | Each island as an SVG file, or all in one, and a changed island goes back in. One clean land colour with a green edge. Drives move the roads of the open map a little. The driving data as a file |
| 2.8.1 | Touch no longer stops when an iPhone takes a finger away without telling the page. With Meter reading 1.9.0 (the photo reader) and Cables 1.2.3 |
| 2.9.0 | The open roads are a draft that drives shape, with their width. The app asks before anything moves, also about the size of a drawing. First visit with Accept and terms, rides of visitors. Collect map data turns the way someone drives. With Meter reading 1.9.1 |
| 2.10.0 | The new layout. One new map of Gan in place of the three wards, with a green shore, white joined roads and its own coast. Extra details for admins. Names to check. Module kit 1.6.0. With Meter reading 1.10.0 |
| 2.10.1 | English names of Gan compared with the map of 2023 of the Maldives Bureau of Statistics |
| 2.10.2 | Fix: the row of categories slides on an iPhone |
| 2.19.0 | Statistics by island: where the devices are, which map people look at, time on each map. New terms |
| 2.19.1 | Blocks that move by themselves: much surer that it is the right block, and one unclear part no longer stops a whole island |
| 2.20.0 | A tick for every button of the menu, for groups and for one person, by island. Module kit 1.9.0, Meter reading 1.12.0, Cables 1.4.0 |
| 2.21.0 | The new menu on the phone: what waits on top, a card for each group, the circle of the person opens it, Categories is a round button at the top right |
| 2.22.0 | People stay signed in until 90 days without use. Limits for devices, for a group or one person. Everyone sees their devices and can sign one out |
| 2.23.0 | Drawings bend to his points and drives, on every island. Blue broken lines where nobody confirmed a block yet. Came inside 2.24.0 |
| 2.24.0 | Steps for each island, one list of everything that changed by itself, going back |
| 2.25.0 | A block moves by itself only onto empty land. Waiting for approval: the corrected version beside all earlier ones |
| 2.26.0 | Free accounts, and limits for a day: searches, directions, houses opened. Nothing changes until he chooses it in Settings, Public map |
| 2.27.0 | The computer: one bar on top with everything in it. 35 types of businesses with 3D pictures |
| 2.28.0 | Icons come with the zoom, by level of importance. A studio. The logo of a place as its icon |
| 2.29.0 | A logo has two sizes, zoomed out and zoomed in |
| 2.29.1 | The causeway joins Fonadhoo without sand across the road |
| 2.29.2 | The picture of shared links shows the whole atoll in 3D |
| 2.30.0 | Green zone, uninhabited islands, a first page for groups and people, a card for people outside the map, a column of buttons on a computer, reading lists |
| 2.31.0 | Google Search: a page about Laamu Atoll and one for each open island |
| 2.32.0 | Watermark in Settings: own text or logo, opacity, on or off |
| 2.33.0 | Robot check (Cloudflare Turnstile) in Settings, off at the start |
| 2.18.0 | Settings in groups, the picture and text of a shared link, the long road between Kalaidhoo and Isdhoo. Module kit 1.8.0 |
| 2.17.0 | Edit the map: move, round, split, join, remove and draw by hand, with a draft, Compare and Find faults. Module kit 1.7.3 (text only) |
| 2.16.0 | Protection against copying and printing: the map goes to visitors in small pieces. Their numbers on the dashboard. Green strips on the main road of Gan. Module kit 1.7.2 (text only) |
| 2.15.0 | Statistics: visits, users, devices, time, internet usage, and the server itself |
| 2.14.0 | Faster loading: the map in half the size and saved on the phone |
| 2.13.0 | Groups with rights by island. Meter reading 1.11.0, Cables 1.3.0, module kit 1.7.0 |
| 2.12.0 | All islands open to everyone with a draft note, the categories in one button, "Add a place" with a pin, the clean drawing of Gan |
| 2.11.1 | Names of the islands in "All islands" do not lie over each other on a phone |
| 2.11.0 | Nine more islands of Laamu. There the drives move blocks by themselves |

2.0.0 was tested on copies with invented data: 4,299 answers for six people and the public were the same before and after; a phone with a waiting reading from 1.9.0 still sent it; broken updates of the app and of a module went back; moving to another server; Node 20, 22 and 24.

1.9.0 was tested on copies of the container and Windows, with older versions updating to it, a phone that had the old version saved, a broken update, and moving to another server.

## Not working, or not proven
- A crooked or blurry photo of a list can give a wrong number without a warning. In one test with a crooked photo it was one reading of 41. Straight photos of his real list had none.
- Not tried on a real iPhone: the compass, the pin, uploading a list photo.
- Not tried: the Cloudflare part of `laamumap switch`, and real Google Maps.
- Water has no price, so it has no amount. Above 600 units of electricity there is no amount.
- The old tests in `tests/older` need a map that went through all versions and have fixed paths. Use them as examples.

## Waiting for him
1. An **Excel** version of the pre-reading list. It was tested only with files made here.
2. **10 to 20 real photos of meters**, for reading the number from the photo.
3. **Is the monthly fee paid for each Sub?** Now it is counted once per house, also when a house has two electricity Subs.
4. Water price, and the electricity price above 600 units.
5. Real underground lines, as SVG layers.

## Left to do, after he writes "build"
1. (Built in 2.10.0: one drawing of Gan in place of the three wards.)
2. **Read the number from the meter photo.** The person always confirms or edits. An unsure number leaves the box empty. Sample: `design/approved-samples/photo-reading-sample.jpg`. Plan in the notes, item 11 after 1.7.1.
3. The monthly fee for each Sub, if he says yes.
4. **Reading and adding meters apart.** The main app's part is built in 2.1.0 (`panel()` in the module kit, section 11). The module's part waits for "build" in the chat of Meter reading, which has the samples.
5. Later: saved places, QR codes for houses, several islands under one address such as maps.laamu.mv with the island name as a setting ("Fonadhoo" is still written into the program).


## New in 2.30.0
His words on 31 December 2026: "now build with all", to the samples that waited. Meter reading 1.14.0 is in its own notes, the column of buttons in its own part below. The grass strip on the causeway is not in it: he says later where it goes.
- **Green zone** ("include green zone", 30 December): the fourth mark of a plot, `zone` in `MARKS` (`colors.js`) and `MARK` (`public/map.js`), first colour `#cbe5b6`, changed in Settings, Map colours. `037.sql`. The four choices stand two by two (`.mk3`), and the list of colours on a phone takes two rows with four (`.ln9.four`). Visitors get it only with the same switch as the other marks. Test: `tests/zone.py`.
- **First page** ("have a setting for the fist page for groups and users when they open"): `first_page` of `people_groups` and `users` (`038.sql`), the key of a button in the menu, so keys of modes and pages must stay the same. Empty: the page used last, as before. The own choice wins, then the first group with a choice. It gives no right. Within half an hour someone comes back to where they were (`startWith`, `firstAgain` in `public/app.js`; `public/first.js`). Free accounts and visitors always get the map. Test: `tests/firstpage.mjs`.
- **Outside the map** ("if someone access this map from where there is no map drawn show a message and offer them go to an island"): `public/away.js`. More than 500 metres from every island, the open land and the driven roads. The card comes once at the start in View, later a small line with "Other islands". Everything is worked out on the phone, the place is not sent. Test: `tests/away.py`; a test phone that starts at sea sets `away` to 1.

### All the islands of Laamu, also where nobody lives
His words (31 December 2026): "can you draw the other islands that i dont have a drawing the map that are drawn are islands that habitat islands, all the other islands are not available is uninhabited islands". To the sample: "that looks good", then "now build with all". Colour 1 of the sample: the same as the other islands.
- They are land of the open map (`openmap.js`, `ground`), not rows of `locations`: no houses, no rights, not in the list of islands, and they cannot be searched yet. The reef goes around the whole atoll.
- `isles` in `openmap.js`: name, place and size of 37 islands, 27 of them new. The name comes when the island is large enough on the screen (`openNames`). Names are from OpenStreetMap, only in English.
- The map can be moved as far as the last island (`layOpen` widens `M.edge`).
- Make it again: `python3 tools/openmap.py <project files>/uninhabited-islands/open-map`. The folder of the nine islands is the older one.
- Left to do: 8 islands have no name (A to H in `uninhabited-islands/2 Islands without a name.jpg`). He was asked. A name goes into `names.json` there.
- Test: `tests/allislands.py`.

## New in 2.31.0: Google Search
His words (31 December 2026): "add seo meta and everything that needs for google an search engines to index this to appear high when people search laamu, or laamu atoll". He saw the sample and wrote "make it" (1 January 2027). Sample and notes: `found-on-google/` in the project files.
- Until then every answer said `noindex`. Now `seo.js` opens `/`, `/laamu-atoll` and `/laamu-atoll/<island>`, only at the real web address, while the map is open to everyone and the switch is on (Settings, Google Search; setting `seo`).
- The pages are plain HTML from the server. They list places by the icon of their category (`ICONS` in `seo.js`) and public businesses, without phone numbers. Never homes or places without a category, and no name with one of the two words that are never public.
- `/robots.txt` forbids nothing on purpose: a search engine has to read `noindex` to obey it. `/sitemap.xml` lists the pages. `/?island=4` opens the map on that island.
- Google Search Console: he pastes the line of Google in the same page. Not tried: the live site, and whether Cloudflare stops search engines.

## New in 2.29.2: the first link picture shows Laamu Atoll
`public/og.jpg` is the whole atoll in 3D, with the credits of OpenStreetMap and Copernicus in it. He wrote "looks good" to it (31 December 2026). A picture that he chose in Settings, Link picture and text, wins over it. How it was made: `laamu-link-picture/` in the project files.

## Repaired in 2.29.1: the causeway joins Fonadhoo
His words (30 December 2026, with a picture): "this should join causeway to fonadhoo".
The beach of the Fonadhoo drawing was painted all around it, so also across the end of the causeway. It was there before 2.23.0, the bending did not cause it. `public/joint.js` works out the piece of road that goes over the beach (`mouths`: as wide as the end of the drawing on one side, as the causeway on the other; `onBeach`: where the causeway only runs beside the drawing). It is worked out from how both lie now, so it stays joined after any move, drive or new width. Nothing in the drawing or the database changes. Only Fonadhoo has a beach of its own; the other places where islands join were fine. Tests: `joint.mjs`, `joint.py`.

## New in 2.33.0: the robot check (Cloudflare Turnstile)
His words: "can you include cloudflair turnstile inside the app like you did tunnels?" and then "build" (2 January 2027). Sample and notes: `turnstile/` in the project files.
- Settings, Server, "Robot check": site key, secret key, a switch, and where: making a free account (every time), signing in (after 3 wrong passwords for a name, or 10 from one place), corrections from people who are not signed in. Starts off. The keys are in `config.json` like the tunnel token; the secret key is never sent back. A move takes them along.
- It goes on only after a check with these keys passed on the web address itself (`robot/try`), and it only counts on that address. On the server computer and its Wi-Fi address nobody is asked: the way in when Cloudflare has a problem. Another web address or other keys: off until tried again.
- `robot.js` on the server asks Cloudflare and checks the address and the action. When Cloudflare does not answer, signing in goes on with the older limits, a new account or correction waits.
- The box runs in a frame of its own (`GET robot/box`) with its own rules, so the app's own Content-Security-Policy stays closed. A refused request answers 403 with `robot: <what>`; `withRobot` in `public/robot.js` then shows a small window and sends again.
- "Stopped in 7 days" counts who was asked and did not pass within 10 minutes (`robots.json`, only numbers).
- Not tried: the real box of Cloudflare (blocked where this was built). The owner's first try in Settings is the first real one.

## New in 2.32.0: the watermark
His words (1 January 2027): "i don't like how laamumaps watermark showing on the map, make a settings for it, opacity slider, editable text or a logo for it". Sample: `watermark/` in the project files, then "build".
- Settings, Map, "Watermark" (right `settings`): on or off (our addition), own text (40 letters, English or Dhivehi) or a logo, opacity 1 to 50 %. A small picture above changes along. Until he changes it, it stays "LaamuMaps" at 6 %.
- `public/mark.js` draws it (`stamp`, moved out of `map.js`), the page is `markPage` in `public/colors.js`. Server: setting `watermark`, `mark.png` in the data folder (also taken along by "Move to another server"), `GET/PUT watermark`, `GET watermark/logo`. `GET state` sends it as `mark`, only to people who see the map without signing in, free accounts too.
- No database change, no kit change. Test: `tests/watermark.py` after `setup_fresh.py`.

## Built in 2.29.0: two sizes for a logo
His words (30 December 2026): "no size slider works only when the map is zoomed to a level where it can see all the icons", "or set the zoom out size slider and zoom in size slider", and "i like that" to "Shall I build that for the next update?".
- `036.sql`: `businesses.logo_far`, default 1. `logo_size` stays and is the size close by. Logos that are there already keep their close size and are like the other icons from far.
- `logoSize(far, near, k)` in `map.js`: far size up to zoom .55 (`OUT9`), close size from zoom 2 (`IN9`), smooth in between.
- `sizeOnMap` in `logo.js` has two sliders, and moving one flies the map to that zoom (`pinGo` in `ask.js`). Button "Use these sizes".
- The map answer has a new `f` (far size) beside `z`, only when it is not 1 and only for places that person gets already. The form sends `far`; a page opened before the update does not send it, then it stays.
- Test: `levels.py` (now 124 checks).

## Built in 2.28.0: icons by zoom, levels, a studio, logos
His words (30 December 2026): "i want some icons to stay on the map like how google map shows", "can i add level as i go?", "yes", "also allow me to rearrange it", studio "3 is goos", "i also need to add a custom icon for some places, for an example their logo", "i want to be able to edit logos size on the map too". Pictures and speed numbers: `icons-by-zoom/` in the project files.
- Every sign on the map has a level: from which zoom it shows. Four at the start: Always (0), Important (.3), Normal (.7), Small (1.5). The kinds and their first levels stand in `public/kinds.js` (last word of each line). What he changes is in the setting `icon_levels` { levels, kinds (only changed ones), no }. At most 8 levels, start at most zoom 4.
- A place can have its own level (`businesses.level`, empty: like its kind). Removing an own level moves its kinds and places to the next one below. Changing the order keeps the zooms where they are, the levels change places.
- `seats()` in `map.js` works out all signs and names for one zoom, for the whole map and not for the screen, so nothing jumps while the map moves. The one that starts first wins. From zoom 3 nothing is left out. When all islands are on the screen there are no signs.
- In the modes of the modules, while marking and choosing houses: only businesses, from zoom .8, as in 2.27.0 (`M.work`).
- Mosque, School, Health and Sports are categories of houses. They get a sign by the icon of their category (`HOUSEKIND`), only with a name. A name with "park" or "garden" gets the plant, not the football. One house of them can't have its own level yet, only the kind.
- Studio: a new kind (36 kinds of businesses, 40 pictures on the sheet, 89 kB, was 78).
- Logos: table `logos` (code = hash of the picture), `businesses.logo`, `logo_size` (0.8 to 2). The phone cuts a square JPEG of 192 points, the server takes only a square JPEG up to 512 points and 90 kB. `GET logo/<code>` answers only who gets that place on the map (`SEEN` in `businesses.js`, the same rule as the map). A logo that nobody uses is deleted.
- Rights: levels need Settings. The level and the logo of one place need the edit right on its island.
- New for visitors in the map answer: `icons` { levels: id and zoom, no names; kinds }, and for places they get already: `l` level, `g` logo, `z` its size.
- Test: `levels.py`.

## Built in 2.27.0: 35 types of businesses with 3D pictures
He asked for cafés, takeaways, carpentry, vehicle repair, groceries, retail and general shops, power house, utilities, markets, corner shop and corner café, and wrote "build everything" (30 December 2026) to the pictures in `business-icons/`.
- 35 types of businesses, in the groups Food, Shops, Services, Island. All types, names, colours, line icons and search words are in `main-app/app/public/kinds.js`; browser and server read the same list. The pictures are one sheet, `kinds.webp` (35 pictures of 112 px, 78 kB), kept on the phone with the program. Own drawings made in Blender, no outside source, no licence needed.
- Order of `kinds.js` = order on the sheet. New type: a line in `kinds.js`, a new SQL file for `businesses_type_check`, the picture in business-icons/icons, then `python3 tools/icons.py <project files>/business-icons/icons` (needs Pillow).
- Businesses that are there keep their type, and get the new picture of that type.
- Map: signs are a little larger (9.5 to 17 px, was 7 to 12). Each is drawn once for its size and then copied. Before the sheet has come, the line icon shows.
- Categories: under the house categories stand only the types that are on the map and that the person may see. Choosing one shows only these signs, at every zoom, and colours their plots (`M.only`). The form has all 35.
- Search: name, words and Dhivehi words of the type. The Dhivehi words were written by Claude; Yoosuf has not checked them.
- Power house and Utilities are businesses or places with a pin. The house category "Utility" stays as it was.
- Test: `kinds.py`.

## New in 2.30.0: the buttons of a group in a column at the left (computer)
He drew a red box down the left edge ("sho each items sub menu like this") and wrote "now build with all" on 31 December 2026. In 2.27.0 the row of buttons lay over the yellow note of Cables ("Do not use them for digging").
- **It stays open** after a choice, a tap on the map and over pages. The name of the group closes it, or Escape when the bar or the column has the focus. Leaving a mode shows the column of the group he is in then. The button of an open page is lit (`pageAt`, `here`).
- **Everything stands beside it:** `seatHub` sets `--h` and `hubL` (14px, or the right edge of the column plus 10). `#pan`, `.edp` and the page begin at `--h`, `--l` comes from it, and `pad.l` = `hubL` + 336 with a list.
- **Too low for all buttons:** `low9`, the name beside the icon. Still too low: `more9`, it slides.
- **Too narrow** (less than 600px left beside column and list): `hubOver`, it lies over the list and closes after a choice or a tap on the map.
- While placing, pinning, driving or editing the map it is hidden and takes no room.
- Test: `topbar.py`. Pictures: project files, `computer-look/column`.
- Fixed on the way: `joints` in `map.js` failed when the map had causeways and no place for a moment.

## Built in 2.27.0: the computer, "Everything on top"
His words (30 December 2026): "show me some modern ui for computer". He chose idea 1 of three pictures and then wrote "build everything". Pictures and notes: `computer-look/` in the project files. No change of the database, the server or the rights. The phone stays as it was.
- **The bar** (`slim` in `app.js`) is still `#side.bar` with `.rl[data-g]`. New: the group `app` (Main app), and the island button stands in it. The search (`#dock`) is a separate element that `seatBar` puts over the free place `#fs9`.
- **Too narrow or large text:** `seatBar` gives the bar `n1` (island only as a picture), `n2` (smaller names) and at last `n3` (two rows). It also sets `--t`, where the space under the bar begins. Everything on a computer is placed with `--t` and `--l`.
- **The buttons of a group** (`#hub`, `seatHub`, `hubOff`): a column at the left, see the next section.
- **A list beside the map** always shows in its mode. Its cross leaves the mode, so the extra "Reading x" button on the map is gone there.
- **Small menus** open right under their button (`under9`). "Show what each button does" is in the menu of the person.
- "Names to check" is always in the menu for people with that right, also at 0.
- Test: `tests/topbar.py` (six widths, four text sizes, visitors, free accounts). `smallmenus.py` and `phonemenu.py` know the new bar.

## Built in 2.26.0: free accounts and limits for a day
His words (30 December 2026): "make a switch in settings in allow for public or must register, people can make a free user and i can limit how much they can use so that can limit how many address searches per day and how many directions they can use etc" / "all registered users go to the free group an i can se all these limits for that group" / "if the user is taken suggest an available user with a number etc". Then "yes" to the four sample pictures.
- **Who can open the map** (Settings, Public map): Everyone, Must register, Only people I add. Settings `public` and `access {must, offer, approve}`. After the update nothing is different until he chooses. Accounts can also be offered while the map is open to everyone, and he can approve new ones first.
- **A free account is a visitor with a name.** In `server.js` `user` is empty for it in every request, and `who` is the account. Only its own password, devices, text size and numbers answer it. Everything else that needs a right gives 403. In the page `me` is empty too, and `acct` is the account. So a new address of the server is closed for free accounts by itself. Never give `who` to a query for map data.
- **The fixed group "Free accounts"** (`people_groups.free`): kind "limits", cannot be renamed or removed. Starts with 20 searches, 10 directions and 2 devices. Whoever registered is in it as long as they have no right. With a right they leave it (`settleFree`), without it they come back.
- **Limits for a day**: searches, directions, houses opened. In the `limits` of a group or person beside `devices`: the person's own one, otherwise the highest of the groups. 0 is "no limit", only for one person. Any group can have them. Visitors have their own numbers (setting `visitor_day`), counted by a cookie.
- `day_uses` holds only marks that nobody can read, and is emptied after midnight Maldives time. The same place twice on a day counts once. A search counts when a result is opened, not while typing.
- **What a limit cannot do:** the houses are on the phone, because search works there. Someone technical can go around searches and directions. It is for normal use, not a lock. Private things never depended on it.
- The terms get a part "Free accounts and daily limits" by themselves when accounts or limits for visitors are on, and are then asked again once.
- Usernames like admin, laamumaps, support cannot be registered. A taken name gets three free ones. One browser can make 5 accounts a day.
- No email or phone number is asked, so a forgotten password is set by someone with "People and rights".
- Files: `free.js`, `032.sql`, `public/limits.js` (asking, the message, the numbers), `public/join.js` (start page, register, waiting).
- Also right now: in People and rights a tap on the words "Own limit" pressed the minus button. It chooses the line now.
- Tests: `free.py`, `free.py pages`. A map where `ticks.py` ran is no good for `groupsui.py` after it: it leaves admin01 in a group.

## Built in 2.25.0: empty land, and versions to approve
His words (30 December 2026): "if there is empty area for the blocks to move, the app can move it, but keep a record of it, it can show the corrected version and earlier versions in the waiting for approval tab". Sample approved with "yes like this".
- A block with empty land moves by itself. "Waiting for approval" (Settings, Islands) then shows the corrected version and all earlier ones. Approve keeps it (`map_moves.approved_at`, `approved_by`). Go back, or tap an earlier version and "Use this one", undoes the newer moves with the same undo as the list of changes.
- A block that would lie on another block or in the sea stays, and the page asks: "Leave it" or "Move it" (orange: what is in the way). The roads around it stay open: the move fades out beside it (`calm` in `room.js`).
- More than 15 square metres count, and 5 m over the shore line do not. A block that lies more than a quarter "in the sea" already is on land that was filled up later: the shore is not asked there (Maabaidhoo has one).
- Moves made before this update that nobody confirmed also wait there, with their versions.
- Tests: `room.mjs`, `versions.mjs`, `versionsui.py`. `shape.mjs` now accepts a question about a single block after the drawing got its shape (1.8 m, from the noise in the invented drives; it was so before 2.24.0 too).

## Built in 2.24.0: steps for each island
His words (30 December 2026): "make sure the app is adjuting blocks as it gets enough data for the places i allowed, can you keep a settings or something like that for me to chose between no drawing, map drawn, points not marked, roads are unsure or not adjusted with actual data etc.. so once i check every step. so it can focus on the next step but keep all the other checked steps open for corrections, i will approve the changes of checked once, i will need to see the automatic changes an be able to revert back 3 or for steps", then "build" to the pictures in `map-steps/` of the project files. 2.23.0 was never published alone, both came as 2.24.0.
- **Four steps** (Settings, Islands): Map drawn, Points, Roads, Blocks, in `island_steps`. Each is Not started, Unsure or Checked. No row = nobody said anything, and then everything goes on as before 2.24.0. The right is `map` on that island.
- **`rulesOf` in `steps.js`** says what may change by itself: a checked step asks, a step that is not started does nothing and asks nothing. `learn.js`, `drives.js` and `fit.js` ask it. Steps do not wait for each other.
- **One switch for each island**, "May adjust by itself" (`locations.auto`, null = as the drawings had it), Fonadhoo too. It is about blocks and roads. If a whole drawing bends by itself stays the switch of that drawing (`drawings.fit`).
- **Roads:** a change of the shape of a driven road is listed in `road_changes` and can be undone. `driven_roads.held`: undone, so it asks. `wish`: what the drives want, shown as a question. "Leave it" asks again after 2 more drives.
- **Bends on an island where the drawing or its points are checked** become a question too (`hold` in `fit.js`, setting `fit_wait`, with a picture of the part that moves most).
- **Changes by itself:** blocks, parts, bends and roads of an island in one list. Undo one, 1 to 4 steps, or back to any moment: one transaction, newest first, all or nothing. The page sends what it showed; if the list changed meanwhile, nothing happens. A block that was changed by hand after the move is refused with that reason.
- "What is missing" counts the roads of the open map inside the shore that were not driven both ways, and shows them on the map.
- Different from the pictures: the switch of an island does not say "Only the step it works on now", because he chose that blocks go on without waiting for Points and Roads.
- **Also, from his video** ("fix this issue"): the account menu on the computer stood behind the bar and stayed open over a panel. A small menu (`#lay`: account, islands, categories, layers) now closes when anything else is pressed (`opener` in `layers.js`), and the account menu is placed beside the circle by its real position. Test: `smallmenus.py`.
- Tests: `steps.py`, `bendstep.mjs`, `smallmenus.py`.

## Built in 2.23.0: drawings bend to points and drives
His words (30 December 2026): "i want the app to adjust the drawing of mine to make it accurate, skew move, resize etc. but don't delete anything, i want my drawings to be marked as red line in blue color, that means it's not accurate, it can get faded as it gets acuracy. the points i set on the maps are exactly where i was standing", "the app can use the existing datas to fix where i have already drove and marked", "it needs not only gan map, it will need to fix all the other islands like this". Sample: `fit-to-points/1 Your drawing bends to your drive.jpg`.
- `fitting.js`: finds the drawn road of every drive (up to 64 m off, with the roads of the open map as a help), makes one smooth move out of points and roads, and gives every block one move, turn, skew and size, so walls stay straight. Nothing is deleted. Plots keep their ids and everything on them (`moveSpots` in `islands.js`).
- It runs once after the update with everything that was collected before (setting `fit_first`), then after every saved drive and new point. Only when something is 3 m or more off, so it does not creep. A drive answers after at most 4 seconds of it, the rest goes on behind.
- Fonadhoo never bends by itself. Settings, Islands, Fonadhoo, "Bend it now".
- The points are never called wrong. From the third point on the whole drawing stays and only bends. A point that is 60 m or more off waits until somebody presses "Bend it now". A point that was set while the drawing was within 4 m of the GPS counts little (`place_points.was`).
- Every bend is a row of `map_moves` with `fit` (the bend itself, 5 to 100 kB). Undo works it out backwards, so everything that came onto the map meanwhile goes along. Newest first. After an undo the drawing does not bend by itself (`drawings.fit`) until the switch is on again or "Bend it now". Putting an older drawing back takes the points along and marks the bends as undone.
- Blue broken lines (`GET fit/lines`, `setBlue` in `map.js`): the outer edge of every block that is not sure. They fade with every drive and point (setting `fit_clear`). Only for the rights map, editmap or collect, on their islands. None on an island where "The position is right" is on, and none on Fonadhoo.
- The green along the shore and the shore itself stay, they come from satellite pictures and the open map.
- A file that was downloaded before a bend can not be uploaded any more, as with the other moves.
- Known limits: Accurate to within the road: a drive in the left lane can not say where in the road the houses end, so about 3 to 4 m stay. Far from every drive and point nothing is known, there the drawing hardly moves and stays blue.

## Built in 2.22.0: stay signed in, and device limits
His words (30 December 2026): "i want it to keep signed in. set a device limit for users, i can create groups for it and asign people to groups so i can set a limit to that group, but also i might set a limit for specific user, and it overrides group rules for them", then "build" to the pictures in `device-limits/` of the project files.
- **Signed in until:** Sign out, signed out by an admin or on another device, a new password (all other devices), the account turned off, or 90 days without use. `devices.js` on the server does it: `stay` moves the 90 days at most once an hour, `start` makes a sign-in, `enter` counts with the row of the person locked. Before it was a fixed 12 hours.
- **The limit that counts** (`limitOf`): the person's own (0 is "No limit"), otherwise the highest of the groups, otherwise none. Nobody has one until he sets it. It is `{"devices":2}` in `users.limits` and `people_groups.limits`, so other limits (free accounts) can follow.
- **"Only the device limit"** is a kind of group (`people_groups.kind` = 'limits') with no islands and no ticks. `withGrants` keeps it out of `groups` (it is in `limitGroups`), so it never touches a right. The kind never changes later.
- **One device too many:** only after the right password the server answers 409 with this person's own devices, and one of them is chosen to end. Nobody is locked out.
- **A lower limit** signs out the longest unused devices in the same step (`change` in `groups.js` compares everybody's limit before and after, so every way to another limit is covered). The page says before Save which ones. The device in the hand stays. Nobody can limit or sign out a person with more rights.
- A device is one browser on one address. No internet address and no place is kept, only the kind, the first sign-in and the last use.
- **On the phone:** `store 'in'` remembers who is signed in here. Signed out from elsewhere: "This device was signed out", the copies go, the store `queue` with waiting work stays. Start without a connection: "No connection. You are still signed in", and it opens by itself (`noNet` in `app.js`).
- Also: open menus close when a mode, the side menu or a drive starts (the account menu stayed open over a drive in his screenshots).
- **Next SQL file: `031.sql`** (`030.sql` belongs to 2.23.0). Tests: `devices.py`, `devices.py pages`.

## Built in 2.21.0: the new menu on the phone
His "build" (30 December 2026) to the two pictures in `menu-redesign/` of the project files. He did not choose between the two ideas, so Idea 1 (recommended) is built. The computer stays as it was, and so does the menu of people who are not signed in.
- **On the map:** the circle of the person stands at the left of the search bar and opens the menu, with the number of everything that waits. Without signing in it is the picture of a person, and "Sign in" is in the menu. Categories is the round button at the top right; a chosen one shows its name and a cross.
- **In the menu** (`mine9`, `card9`, `few9`, `wide9` in `app.js`): Names to check, Requests and Photos to approve stand on top with their number, grey at 0. Then a card for each group. No button stands alone in a row: the first one becomes a wide one, or five stand side by side when the phone is wide enough. An unfinished reading list shows its progress and "Continue". With 8 buttons or less they are large, the own work first.
- New buttons and modules get their place by themselves. Test: `tests/phonemenu.py` (every number of buttons, small phones, large text).
- **Meter reading 1.13.0** comes with it (own list only, new reading colours, closest house first, Dashboard, Test mode as a button; see its `WISHES.md`). Its buttons have their own icons now (`scan`, `bars`, `give`, `cal`, `clock`, module kit 1.10.0). Its update switches Test mode ON once where readings exist, because he asked for it. Tests on such a map switch it off first: `PUT /api/trial {"on":false}`.

## Built in 2.20.0: a tick for every menu button
His words (30 December 2026): "these are all user rights, show me the user and user group rights page", then "approved" to the pictures in `rights-by-button/` of the project files.
- **Every button has a right of its own** (`menu` in `rights.js` and in each `module.json`), with small ticks below it (`under`). The page of a group and of a person are built from the menu itself, so names from Settings, Menu names, show there too. A new button must bring its right (module kit, section 15).
- **`public/ticks.js`** is used by the server and the page: what comes along (`needs`), what is offered along (`brings`), what has no tick (`hidden`).
- **Single ticks:** one person can have more or less than the group, by island. Tables `user_changes` (what he ticked) and `user_has` (the result, written by `settleRights` in `rights.js` after every change of people, groups, islands and modules). `may()` in SQL reads `user_has` for these people.
- **`028.sql` moves everyone over:** the old right brings the new ones (`split_right`). 54 people with all kinds of rights had the same menu and the same answers before and after.
- Someone with only "People and rights" has no Settings button any more: there was nothing in it for them. "Upload my list" comes with "Reading". "Islands and drawings" is a small tick below Settings.
- Tests: `ticks.py`, `groups.py`, `groupsui.py`.

## Built in 2.19.1: surer blocks
Two faults of "blocks move by themselves", found with invented drives. Nobody saw them on the real map.
- **One unclear part stopped the whole island.** `judge()` in `learn.js` now leaves out only the blocks of a part with an open question.
- **A wrong block could move, 1 to 2 m.** The 112 tries of 2.11.0 did not find it, tries on all nine islands did (most on Kunahandhoo). Many drives made the app believe it knows the middle of a road to 12 cm, but real roads are not that straight. `firmly()` in `learn.js`: the middle counts as sure to 35 cm at best (`BEND`), the block must explain clearly more than its neighbours, and nothing moves alone when other blocks near it, or more than two on the island, are off too (then a whole piece is off). More than 3 m is always a question.
- Checked: 420 tries, 210 of them with a third of the island drawn beside its place: no wrong block moved. The right one moves in about 4 of 10 tries, for the rest the app asks as before.
- Questions are as they were, a person still has to look at them: a question can name the wrong block.
- Tests: `firmways.mjs` (makes the drives of one island, needs a map), then `firm.mjs` (tries without a server). Their file holds a drawing: never commit it.

## Built in 2.19.0: islands in Statistics
His words (30 December 2026): "can you get devices loction and include in the dashboard, so i can see which island uses the map more and stuff". He chose "Build all four".
- **Where the devices are:** the phone works out its island itself (`hook.isle` in `where.js`, up to 500 m from the shore) and sends only the number of the island, only when location is on already. It never asks for it. 0 = Elsewhere, nothing = Not known. The server keeps only the last island of a device (`devices.isle`, `027.sql`), no list of where it has been. Below 5 devices it says "under 5", and the server does not send the number. The device list does not show it: never add it there.
- **Which map people look at, and how long:** `count.js` looks every 5 seconds which island is in the middle of the screen. It counts from 10 seconds in a visit on. `isle_days` has only counts for each day.
- **Terms:** "Your visits" says it (`VISITS` in `stats.js`; `OLD` has what it said before, `ISLES` comes in when he wrote an own part). `firstVisit` counts 2 higher while counting is on, so every visitor accepts once more, and nothing is counted before that. When something new is counted: change the words, put the old ones into `OLD`, and raise that number again.
- People who are signed in are counted too, as before.
- Test: `tests/islestats.py`.

## Built in 2.18.0: Settings in groups, the link, the long road
He chose "Build all four" on 30 December 2026 (the fourth, islands on the dashboard, is 2.19.0).
- **Settings in groups.** "keep simmilar settings grouped". People, Look, What everyone sees, Map, Houses, each module, App, Server, Database. Only the order changed. A module's line can go into a group of the app with `at` (module kit 1.8.0). A new setting goes into the group where someone would look for it.
- **Link picture and text.** "keep a setting for me to add an og image and texts update option". Settings, What everyone sees. `linkPage` in `pages.js` cuts the picture to 1200 x 630 and under 280 KB (WhatsApp leaves out big ones). The server keeps the setting `link` and the file `link.jpg` in the data folder, and writes them into the page (`linkNow` in `server.js`). The file goes along when the map moves to another server. A house or shop keeps its own picture. An empty box brings the first text back.
- **The long road between Kalaidhoo and Isdhoo.** "isdhoo and kalaidhoo is one island, but government decides that they will call it two island there is a long road that connects two island, can you draw it on the map?" From OpenStreetMap (`JOINS` in `tools/openmap.py`), 12 m wide, `join: 1`: it stays whole beside plots. Both islands stay two islands and drafts. To take it out: empty `JOINS` and run the tool again. `fixPatch` in `isles.js` takes a wrong white square off Kalaidhoo, once.
- **Edit the map:** the place of a removed plot under 1200 m2 becomes white, so no sliver of land stays (`paint` in `edit.js`). A big one becomes land.
- Tests: `tests/link.py`, `tests/twovillages.mjs`.

## Built in 2.17.0: Edit the map
His words: "an editing tool in the panel" (29 December 2026), and "build" to the four sample pictures (`edit-the-map/` in the project files).
- **Where:** a mode `change` in the group Map, right `map` on that island. Computer: panel on the left, bar on top. Phone: bar on top, sheet below, a magnifier while a point moves. Join, Split and Remove also need the right `edit`.
- **`public/edit.js`** is the geometry, the same file on the phone and on the server. A drawing is a state, a change makes a new state, nothing is changed in place. Changes: `move`, `round`, `join`, `split`, `gone`, `block`, `green`, `road`, `strike`. Plots beside a moved one come along, and so do the lines. Lines that did not change keep their text exactly.
- **`public/change.js`** is the screen. `patch()` in `map.js` shows the draft and keeps what the server sent; `M.twin` draws both for Compare.
- **`edits.js`** is the server. The draft is in `map_drafts`, one for each person and drawing, and nobody else gets it. Without internet it waits on the device (`keep`, "change ...") and goes later. "Put on the map" plays the changes again on the drawing of that moment, all in one step or nothing. Each change knows how the plots looked before (`b`, a short mark): when someone else changed them meanwhile, the person is asked.
- **What stands on a plot goes along:** door, shops, corrections, cables. `map_edits` remembers it, so when an older map comes back, the names, joined houses and spots come back too (`namesAgain`, `pinsAgain`). Joining and removing use the same way as joining a split block (`into` in `lands.js`).
- **Older maps:** Fonadhoo gets a version called "Changed by hand", the other islands an entry in Older maps. An older map from before a split that was joined again meanwhile can be refused ("Undo that first").
- **Later drawings:** an island file that was downloaded before a change by hand is refused, and "Check the new map" for Fonadhoo warns. **An update of ours that changes the drawing of an island must look into `map_edits` first**, and leave the plots that were changed by hand, or ask him.
- **Find faults** shows extra lines, double lines, square corners at a road and gaps up to 1.2 m. Nothing changes by itself. On the clean Gan: 28 square corners and some narrow gaps, some of them can be real paths.
- **Not possible yet:** more or fewer corners on a plot (split and join do it), a road straight through a plot (split it on both sides and remove the part between), and new roads on Fonadhoo, where everything between the plots is road.
- "Split a block" in the menu (sample `split-a-block.jpg`) is in it as the tool Split.
- Tests: `tests/change.mjs`, `tests/changeui.py`.

## Built in 2.16.0: protection against copying and printing
His words (29 December 2026): "but i don't want anyone to be able to get the map files, or print them", "acreenshots are ok, how would a technical person can copy?", "i don't want to make it slow", "compared to now, how slow it would get if we do that? and what's it for the server?", "add the the small image split thing, how many splits, how much data and all those stuffs".
- **Pieces** (`pieces.js` on the server, `public/bits.js` on the phone). Visitors first get a light map of everything: all names, but every line on a grid of about 2 m and very small things left out. The exact lines come in pieces (about 270 of 5 KB) for the part they look at, from `GET map/bits?n=…`. All pieces together are exactly the map (`tests/bits.mjs`). A piece is named after its content, so only changed pieces are loaded again. The last 160 stay on the phone, locked like the map. Directions are looked for on the light map first, and once more after the exact pieces beside the way came.
- **Slowed down:** one place on the internet gets half of all pieces as fast as it asks, then one new piece every ten seconds. This adds up again while nobody asks, because many phones in the Maldives share one internet address. What it had that day it always gets again. All pieces from one address take about 22 minutes. A patient person with many addresses can still collect everything: nothing that shows on a screen can be locked completely. He was told.
- **People who are signed in** still get the whole map at once, on all islands.
- `GET map` without the header of the app gives a visitor nothing ("The map is not a file."). Printing: `@media print` at the end of `app.css`. The light name on the map: `stamp()` in `mark.js`, visitors only.
- **On the dashboard** (Internet, and the last row on a computer): how many pieces and how big, sent, data, share from the saved copy, slowed down, refused. Table `piece_days` (`025.sql`). The phone tells the number of saved ones with its beat (`hook.had`).
- **Measured** (visitor, new against 2.15.0, all islands): slow phone line first opening 7.7 s against 11.1 s, again 3.5 against 3.8; 4G 4.5 against 5.2, again 3.3 against 3.8. First download 0.74 MB against 1.27. A new area gets its exact lines after about 1 second, the light ones show at once. Server: about 20 ms of processor for a visit against 5, and about 100 MB more memory.
- **Green strips on the main road of Gan.** He asked to have the green in front of the houses on Sinaaee Magu back, as in his drawing. `ready-2/clean-2.json` has them as `verge`. `tools/gan.mjs` puts them below the plot lines with `e: 2` (a way may cross them). The white road below stays whole, so that the app still knows it as land. `vergeGan` in `gan.js` adds them once on an installed map (setting `gan_verge`), older state in Older maps. A green area that comes back in a changed SVG file gets its `e: 2` again (`crossed` in `isle-file.js`).
- Tests: `tests/pieces.py` (with `all` on an own box: takes the whole map), `tests/strips.mjs`, `tests/stats.py`.

## Built in 2.15.0: the statistics dashboard
His words (29 December 2026): "i need the list of devices this has used and hit rates data transfer rates and how long people stays inside it. a complete statistics in a dashboard", "dashboard?", "i want those datas on the dashboard. internet usage. sever load, processor, memory, disck, etc", "i need the statistics of users, average time people stays on the app how many devices have used", "all in a nice design, use charts graphs, etc". To the second sample (`statistics/new-sample/` in the project files) he wrote "that looks good".
- **Where:** menu, Main app, Statistics (`public/stats.js`). Right "See statistics" (`stats`), for the whole app. People who are signed in show with their account name, everybody else is "Visitor".
- **The phone tells** (`public/count.js`) about once a minute that the map is open on the screen, and which of four things were done: opened a house, searched, asked the way, shared. Never which house or which words. Ten minutes without a touch stop the time, unless the map follows someone. Visitors are counted only after "Accept"; the terms got a part "Your visits" (`VISITS` in `stats.js`), so everybody accepts once more. Switch "Counting visits" in Settings, Public map.
- **The server counts** (`stats.js`): a device is a random number in the cookie `lm_d`, only its hash is saved. No internet address, no place, no name of a visitor. A new visit begins after 30 minutes away. A device that did not come for a year is forgotten, the totals of the days stay. Hits and bytes are counted in memory and written once a minute. Tables in `024.sql`.
- **The server itself** (`machine.js`): once a minute processor, load, memory, disk and network, one row an hour in `server_hours`. In a Proxmox container processor, memory, disk and network are those of the container. The load often is the one of the whole computer: the app compares the number of programs that the load knows with the ones it sees itself, and the card says "LaamuMaps only" or "Whole computer". Not looked at on his real server. What cannot be read says "Not available here" (load and network on Windows).
- "All good" ends when for ten minutes the processor is at 80% or the memory at 85%, or the disk is at 85% full. These limits are ours, he has not chosen them.
- Test: `tests/stats.py` (needs `FM_SQL`, a command that runs one line of SQL).

## Built in 2.14.0: faster loading
His words (29 December 2026): "it's taking a bit to load now since we have all the islands", "can it cache in browser? so it can load faster?", "i don't want to make it slow". The protection against copying is a later update.
- **What was slow** (measured with all 11 drawn islands): the whole map, 2 MB, came at every opening; `beside()` in `public/measure.js` (roads of the open map next to the drawings) kept a phone busy for seconds; the server needed 1.7 s for each signed-in person because of `PLACED`.
- **`public/pack.js`**: the map answer packed (`GET map?p=1`), half the size. Numbers are steps in hundredths of a unit, so a plot of another island can lie 2 mm beside its number in the database. The server never takes numbers back from it. `GET map` without `p` still gives plain JSON, the tests use it.
- **The answer is kept on the server** for each person (`mapOf` in `server.js`) until somebody signed in sends anything, `changed()` is called, or the day ends. Its mark (`X-Map`, and `map` in `state`) is made from its content. With `have=<mark>` the server answers 204, nothing to send.
- **The saved copy** (`saveMap`, `savedMap` in `public/db.js`): under `map` in `keep`, for one person, locked with a key that cannot be read out of the browser (only over https). It goes at sign-out, when the rights change or when another person signs in. Without internet it still only opens for people with a mode that works offline.
- The files of the app come small (gzip) and are named at once in the start page (`modulepreload`).
- `map.js` makes the path of a plot when it is drawn (`PLOT`), and draws only the lines that are on the screen (`reach`, `seen9`). The small picture of everything (`behind`) comes a moment later.
- **Measured** in a slowed-down browser (a phone 4 times slower than the computer), from tapping until the map is there: again on 4G 7.3 to 4.2 s, again on slow internet 15.9 to 4.1 s, first time on 4G 9.6 to 5.6 s, first time on slow internet 19.2 to 10.7 s. After that the old version was busy for many more seconds, the new one is not. Download at every opening: 2 MB to 1 KB. Server: 1.7 s to 0.02 s for each opening by a signed-in person, 0.7 s once after a change. Not measured on a real phone.

## Built in 2.13.0: groups with rights by island
Sample pictures and notes: `rights-by-group/` in the project files. The rules are in section 2, Rights.
- **Server:** `rights.js` knows where every right counts (`can(user, right, island)`), `groups.js` has the people and the groups, `023.sql` the tables and the SQL functions `may`, `may_somewhere`, `might`. `can` without an island is only true for all islands, so a forgotten island shows too little and never too much. An address says its island with `at(right, find)`.
- **The boxes of a house** know who may see them: `detail_fields.about` is `owner`, `contact` or `other`. The update guessed it from the name; it is changed in Settings, Address details. A new box starts as `other`.
- **History** knows its island (`history.location_id`). Lines from before 2.13.0 have none, so only people with the history of all islands see them.
- **Phones:** when the rights of a person change, the kept copy of the map, meters and lists is emptied at the next contact. Readings that wait are sent, also when the island was taken away in the meantime (`rights_ended`, 62 days). They are marked for whoever checks.
- **Pages:** `public/groups.js`. People and rights has two tabs, People and Groups. On a computer the groups are one table with all ticks.
- Meter reading 1.11.0 and Cables 1.3.0 follow the islands, module kit 1.7.0. A meter without a house is only for people with the right on all islands. A line belongs to the island of its middle. Older versions of both are closed for people with only some islands.
- Tests: `tests/groups.py` asks every address of the server as eleven different people and looks for invented words of the other island. `tests/groupsui.py` uses the pages, and the phone of a reader whose island is taken away.

## Built in 2.12.0: open islands, categories, places, clean Gan
- **All islands for everyone, with a note.** His words, with a picture of the island list where "Only after sign-in" under Gan and the nine islands is circled: "why does this say? maybe show it to public and say map is not calliborated or might not be acurate or something like that" (29 December 2026). The sample shows a drawing of an island, so it is only in the project files: `islands-for-everyone/`. The update opens Gan and the nine islands by itself, once (`locations.shown`); each can be closed again under Islands, "Show to everyone". In the list "Draft, may not be accurate yet" in place of "Only after sign-in", and "Draft map, may not be accurate yet" on the map while someone looks at such an island. A switch in the page of the island, "The position is right", takes the note away. An island that he closes still says "Only after sign-in" to people who are signed in.His rule for it: "even with a map finalized, never show any other house details like owner name, contact etc." So opening an island, or "The position is right", never changes what the server sends to people who are not signed in: no owner, contact, detail or meter, on any island. The build needs a test for that on every island. (Rights by group and island, from the same message, are made in a thread of their own.) Built.
- **The categories in a dropdown.** His words, with a picture of his iPhone where the row House, Mosque, School, Sports is circled: "i think this could be a dropdown" (29 December 2026). Sample: `design/samples/categories-dropdown.jpg`. The row is gone. A button "Categories" stands next to the name of the island, a tap opens a list with "Show all" and every category that is on the map, and the chosen one stands in the button with a cross. The same on a phone and a computer, signed in or not. The tools of House details (Mark houses, Select areas, Name a road, Add a place) and the buttons of modules stay a row. Today: `chips()` in `app.js`. Built.
- **"Add a place" with a pin.** His words: "add a location add too (like set a pinpoint to add a name, usually for businesses)" (29 December 2026). Sample: `design/samples/add-a-place.jpg` (names invented). A button "Add a place" at the top in House details (right `edit`), then the pin anywhere on the map ("It is here" or "Use where I am now"), then the form of a business. The pin says if it is in a house: then the business is added to that house as now. Outside every house it stands on its own. Kinds: shop, café, restaurant, other business, and "Place" for what is not a business (a jetty, a park). Only a name is needed, public from the start. Found by search, with directions. To build: today every business has a house (`address_id NOT NULL` in `010.sql`), so a new numbered SQL file, `onMap`, `find`, `bizCard`, the map file (`svg.js`), moving a drawing (`moveDrawing`, `nudge`) and the module kit (`business.*` without a house) must all allow none. Built.
- **How the draft note works.** `locations.exact` (`022.sql`): off means draft. The public map gets `dr: true` for such an island. The switch "The position is right" is on the page of the island (right `map`). It changes only the note. **Owners, contact numbers, details, meters and house photos are never public, on no island, also when its map is finished** (his rule, 29 December 2026). `tests/place.py` fills the details of a house on all 11 islands and checks what a visitor gets.
- **Places outside a house** are rows of `businesses` with `address_id` null and their own `location_id` and `drawing_id`. In the browser they have a virtual house (`alone: true`). They move with the drawing they stand on. An island with a place on it can not be removed. Not yet: directions to a place on an island without a drawing, and a place on Kahdhoo or Maandhoo does not follow when Fonadhoo gets a new position.
- **Clean Gan.** `tools/gan.mjs` reads `ready-2/clean.json` (since 2.16.0 `clean-2.json`, with the green strips). On a map that has Gan already, `cleanGan` in `gan.js` puts the clean shapes in once (setting `gan_clean`). Houses, names, meters and ids stay. A plot that someone changed, a split block and a moved block keep their change. It does nothing when his own drawing is there. The drawing before it is in the list of older drawings. "Move blocks by itself" stays off for Gan until he answers.

## Built in 2.11.0: nine more islands, and blocks that move by themselves
On 29 December 2026 he chose "Build, blocks move by themselves" on the card "Build these nine islands, and may driving data move blocks by itself?" (thread "Add nine more Laamu islands"), then wrote "update the maps". Data and samples: `nine-islands` in the project files, with a `READ-ME.md`.

**The islands.** Isdhoo, Kalaidhoo, Dhabidhoo, Maabaidhoo, Mundhoo, Maamendhoo, Hithadhoo, Kunahandhoo, Maavah: 3,399 plots, 2,229 with a name (English only). `node tools/isles.mjs <project files>/nine-islands` makes `main-app/app/isles.json` (never commit it: names of houses). `isles.js` puts them on the map once (`isles` in the settings), after Fonadhoo has a place. An island that someone added already and that has a drawing or houses is left alone, one without gets the drawing. They start closed to people who are not signed in. `PRIVATE names left off.json` (names of persons) is never read by the tool.
- The open map covers them too: `python3 tools/openmap.py <project files>/nine-islands/open-map` (now `uninhabited-islands/open-map`).
- "All islands" now shows the whole atoll, and names of islands that are close together stand under each other (better on phones since 2.11.1).
- Places are a few metres exact. Kalaidhoo and Maavah are the least sure.

**Blocks that move by themselves.** The switch is on the page of each drawing (Settings, Islands): on for the nine, off for Gan. Fonadhoo has none: there and on Gan the app asks, as before, until he says otherwise. `alone()` in `learn.js`, `021.sql` (`drawings.auto`, `map_moves.auto`).
- Needed (`ALONE`): 6 drives on 3 days, three driven roads around the block, 1 m off or more. At most 3 m for a block in all, and 8 m for a whole part. More than that, or less sure, is a question. What was undone never moves by itself again.
- Why so strict: with the rule for questions (4 drives, 2 days) two wrong blocks moved 1.4 m in a test. They were seen from one or two roads only. In 112 tries with invented drives no wrong block passed the three roads.
- "What the drives found" has the list "Moved by itself", each with Undo, and the history has a line for each.
- Blocks are only worked out anew when a plot of that drawing changed (`blocksOf`), and parts only for drawings where someone drove. Without this a saved drive took 6 seconds.
- Tests: `isles.py`, `alone.mjs`, and `rows.mjs`, which compares every row of the database before and after an update. The older tests know four islands, so they run on a map without `isles.json`. Only invented drives, not a real road or iPhone.

## Built in 2.10.2: the row of categories
"i cant slide this part" (an iPhone, House, Mosque, School ..). Known WebKit bug 183870, still open: a row that slides must not have `pointer-events:none` itself, even when its buttons take the finger. Chrome does slide it, so tests with Chrome did not see it. Now `#chips` takes the finger, is only as large as its buttons (`--cl`, `--cr`), and starts at the right place with large text on a computer. Test: `slide.py`, which also looks for the same mistake in all style files. Not tried on a real iPhone here.

## Built in 2.10.1: English names of Gan from the map of 2023
"this is also a gan map, compare the names and uodate it as necessary, but i think the earlier map looks better. so keep it only use this to update english names". The PDF is from the Maldives Bureau of Statistics (ArcMap, December 2023) and has about 880 labels. Each label was laid on the plot of our drawing (458 equal names as fixed points, about 6 m exact). A name was only changed when the Dhivehi of the drawing says the same name: 107 names, and 66 that the app wrote were confirmed. The list is `gan-map/ready-2/fixes-2023.json` in the project files, `tools/gan.mjs` puts it into `gan.json`, `fixNames` in `names.js` uses it once. What a person corrected or checked stays. Every change stands under Names to check, Checked until now, with Back.
- Not changed: other spacing or apostrophes, English words that the PDF writes by sound (Crown, Vegas), and 67 plots where the PDF has a quite different name. 101 labels have a name only in the PDF (some are names of people: do not add those). Both lists went to him as an Excel file.
- `020.sql`. Test: `names2023.py`.

## Built in 2.10.0: new Gan map, new layout, names to check
**The new Gan map.** "here is an updated gan map use this and remove my old one, use the existing address if this doesn't have it. remove all the marks like the one i marked. use the compass to adjust it but fully don't depend on it, i will still mark the location later".
- `tools/gan.mjs` makes `gan.json` from the project files (`gan-map/ready-2`, prepared in the thread "Add Gan map from three files"). `gan.js` puts it in once, at the start of the new version: the three ward drawings become one, 2,026 pairs keep their ids, so houses, meters, cables and joined places stay. An old name stays where the new map has none. Settings, Islands, Gan lists the plots to look at, and the older drawing can be put back.
- Plots with a person's name stay off the map until he says so (`PRIVATE people.json` in the project files, `gan.mjs` stops when one slips in). The road "Councillor Magu" is not sent to people who are not signed in.
- **Extra details** (block labels, dots, plot numbers, measures): "don't show it to public. not even on my map view. keep it in a setting to allow it for admins". Settings, Extra details. Off: nobody gets them. On: only people with the right `settings`.

**Roads and shore.** "i think gan needs to adjust the drawing of yours. maybe use the updated drawing for roads, once i draw maandhoo and kahdhoo i will upload the map of my own".
- `groundOf` gives `coast|lanes`: the land between plots, and narrow roads or wide avenues that the drawing shows with two lines (`lanesOf`). They are white. The open map's roads stop where a drawing is, also the ones just beside it (`beside` in `measure.js`), and so does its shore (`ownShore`).
- The outline of Gan comes from the drawing (`data.shore`). The green along it, about 14 m wide, is made in the Gan thread: "Build, same width as Fonadhoo", then "close the gaps, and still keep gan as partaly draft. open for improvements". The green is a filled line with `e: 2` (a way may cross it), 257 small white pieces close gaps in roads (`data.white`, `lane: 2`), `data.draft` shows "Draft" in Settings, Islands, Gan. All of it moves with the drawing. Drives, points and a new drawing still correct it.
- "i don't think i'm using openstreetmap in gan anymore". Still from there: the main road and one crossing from the last houses of Mukurimagu to Maandhoo, the thin north tip, about 500 m of shore at Thundi harbour, the south end, harbour walls and the north jetty, a few short tracks, two names. So the credit stays, but it is only a small "i" where nothing of the open map is on the screen (`openSeen` in `map.js`), and after 7 seconds elsewhere. "hide this", "make it shorter": the page Who made this map is short now.

**Directions between the islands.** "give directions from gan and back too". Before this, the way from one drawing to another went only over roads that someone had drawn by driving. Now `links.js` also uses the roads of the open map and the causeways (`outside()`), with crossings in the middle of two roads. It works from a house to a house and from where the phone is, also on Kahdhoo and Maandhoo. `tests/ways.py`.

**New layout.** His picture was the reference: "this is the layout that i realy l ike. use this as reference. improvise and make it better". See Layout above. No page, button or setting went away, the names from Settings, Menu names are used.

**Names to check.** "keep a list of converted names for users with rights so i can correct it manually,". 1,027 English names of Gan were written from the Dhivehi: 400 are guesses, 447 by sound, 180 roads. Menu, Names to check, only with "Edit names". Tick: right. Pen: correct it, on all plots with the same Dhivehi name. `019.sql` (`names_to_check`), `names.js`, `check.js`. The corrections are in that table: use them when the drawing of Gan is made again.

- `018.sql`, `019.sql`. Tests: `newgan.py`, `names.py`, `ui.py`, `ui.mjs`. Everything was tested with made-up data on copies, not on a real iPhone.

## Built in 2.9.0: draft roads, questions, first visit, rides of visitors
He wrote "ok. build." on 29 December 2026. Samples: `design/samples/draft-roads.jpg`, `design/samples/first-visit-accept.jpg`, and `draft-roads/Gan question and first visit.jpg` in the project files (with plots of Gan, so not here).

**Draft roads.** "the one that you drew, from causeway to gan. i need the app to know its a draft and use datas to adjust the roads and its width, where it bends and so on".
- Every piece of the open roads and causeways that no drawing covers is a draft. The first drive takes it all the way to where he drove, with its bends (`openShape` and `pushes` in `measure.js`). More drives: the middle of both ways.
- Width: only from driving there and back in one drive, twice or more, because the mistake of the phone is then the same both ways. Twice the distance between the two ways, 3 to 16 m. It is a guess. A width by hand (`road_widths`, `PUT widths`) always wins. Collect map data, tap a road: here 200 m or the whole road, - and +.
- **The main road from Fonadhoo to Gan has two lanes, causeways too.** His words (29 December 2026): "the main road from fonadhoo to gan has two lanes including causeway, so people will drive on both side, use that data to correct the drawings you did and adjust gan roads when it has enough data". People drive on the left, so a drive one way is one lane: the road is put 3 m to the right of it (`LANE`, `MAIN` in `drives.js`, the widest open roads and the causeways). Both ways: the middle. The width also comes from different drives there, from 5 each way. `tests/lanes.mjs`.
- About 3 drives each way: "Checked" (`SURE`). `driven_roads.spots` knows it every 40 m. Only people with the right `map` see the broken orange edge, and only they are told: the server leaves it out for everyone else (`drivenOn`).

**Ask before anything moves.** "adjuct road should only offer with enough data in fonadhoo. but in gan im not sure how well it matches". The switch "Move blocks by itself" is gone. The page "What the drives found" has the questions, with a picture of now and after, "Adjust it", "Not now" (comes back after 3 more drives) and Undo.
- Fonadhoo: 10 drives on 5 days, both ways. Other islands: 4 drives on 2 days, both ways (`ruleOf` in `learn.js`). Rides of visitors do not count for these numbers.

**Proportions of a drawing.** "i dont know if the gan map has the proptions right. so if the data is tellin you its not right. you can ask me if i want to make the adjustments."
- `warp.js` makes parts of blocks that are near each other and run the same way, and looks for the move, turn and stretch of each part so that the drives and the open roads lie between its plots. `shapeOf` in `learn.js` decides: it asks only when more roads fit than before, nobody drives through plots, and no other place fits nearly as well. Otherwise the page says what is missing. `bend` in `islands.js` moves plots, doors, businesses, lines, texts and roads, and tells the modules. Undo is exact.
- Tried on his real drawings with made-up drives along the open roads (`gan-map/source/proportions.py` was the first look): Thundi fits and is left alone. The middle of Mathimaradhoo (292 plots) is found, 14 m to the north-east and 3 degrees, but 17 plots would then lie on the parts beside it, which stay "not sure". So the app says that and does not ask (`near`). An idea for later: let such a neighbour go along. Mukurimagu stays "not sure" too. Only real drives can tell more.

**First visit.** "for the public, use their data too so it can also help. also mention when they visit the map first time", then "you dont need to ask them to help. maybe accept button to use our terms ?", "do not say welcome to laamu maps", "just say LaamuMaps". One card with the title LaamuMaps, the text, Accept, and a link to the terms (`visit.js`, `rides.js`). Before Accept the app does not ask for the place and sends nothing. Terms are in the menu of visitors, with "Use my rides for the map". Texts, the rides switch and "Show it to everyone again": Settings, Public map, First visit. The server refuses a text that does not speak of rides while rides are used. People who are signed in are not asked, and their rides outside Collect map data are not used.

**Rides of visitors** (`public_rides`). Only while the map is open, with location on and at riding speed. The first and last 100 m stay on the phone. The rest goes in pieces of 600 m with a gap between them. Saved: the places and the day. No name, account, device mark, internet address or time, and nothing that joins the pieces. They count half in the shape of a road, and only where someone with the right drove too. A road that only visitors ride (3 rides, 2 days) is suggested: "Draw it" or "Not a road".

**Collect map data turns** the way someone drives ("can you make the map rotates to my phones point when i drive?", "oit doesn't turn"). It was made to stay straight there. Also, when he tapped Start before the first place came, the map never followed. The compass button makes it straight, "Follow me" turns it again.

- `017.sql`. `drives_move` in the settings is no longer used.
- Tests: `openroads.py`, `visit.py`, `shape.mjs` (after `islands.py`), `learn.mjs`, `collectturn.py`.
- All of it was tested with invented drives, not on a real road or iPhone.

## Built in 2.8.1: touch that stopped working
"sometimes the touch function stops working when i'm using the app" (28 December 2026).
- The map counts fingers. An iPhone can take one away without "up" or "cancel": iOS 27 does it when a touch becomes something of its own (found and fixed by Flutter too, issue 188781), and it may happen when another app comes in front. From then on the map thought that a finger was still down: no tap counted, one finger zoomed instead of moving, until the app was opened again. `tests/touch.py` shows it on 2.8.0.
- `lifted(f)` in `ui.js`: whoever waits for a finger gives a function. It runs when the last touch ends, when a new first finger comes down, and when the app goes to the back. Used by the map, the zoom buttons (they could go on zooming), the card, the side and the list. **Every new thing that is dragged must use it.**
- Then he wrote: "it happend when i was driving, it wouldn't let me touch finish or cancel or anything". While someone drives, the map moved, turned and was drawn again on every picture of the screen, for every word of the compass, with glass bars over it, and the whole drive was drawn each time. On a slowed down test phone nothing was left for the buttons (7 pictures a second after 33 km). Now:
  - `M.easy` and following (`lead`) draw about 20 times a second, at most twice as sharp as the screen's own points, with `body.led`: no glass. The compass alone draws 8 times a second.
  - Only what is on the screen of a drive is drawn (`fresh` in `collect.js`).
  - The buttons of the drive are made once. Before, they were made again when the width or the words changed, and a button that is replaced under a finger does not hear the tap.
  - Every place is written on the phone at once: the drive in `drive`, the newest places in `drive-end`. `tests/longdrive.py`.
- Two fingers on a bar over the map no longer zoom the whole page. After typing, the page goes back to its place when the iPhone leaves it pushed up. Both are only precautions.
- All of it was found by reading and with invented fingers and drives on a computer, not on his iPhone.

## Built in 2.8.0: island files, one land colour, drives that correct open roads
His words (28 December 2026): "can i download the svg file of the map?", "yes as a separate island, or in full", "make both", "so if i needs a change in the island i can do it and upload it", "yes for the question, i want it to be able to draw a little. and i need its data downloadable so i can give it you to adjust it". He chose "Build A, with green edge" (sample `gan-map/8 One clean land colour.jpg`).
- **Download** (`svg.js`, right `mapsvg`): `map.svg?island=<id>` or `=all`, north on top. Fonadhoo by itself is still the old file, in the numbers of its drawing. The first layer is called "LaamuMaps file 12": number 12 is a row of `map_files` (`016.sql`) that knows the island, where the sheet lies and where its drawings lay then. The files of single islands are kept in `<data>/mapfiles` (the last 40), because comparing the changed file with the file as it was tells exactly what he changed.
- **Upload again** (`isle-file.js`, right `map`): Settings, Islands, the island, "Upload the changed file". Only the layer Map is read. The app says how many plots stay, changed, are new or gone, then changes it. Plots without a change are not touched. Split blocks stay split. Names stay unless he turns the switch on. The last 12 older drawings are kept (`drawing_versions`) and can be put back on the page of the drawing. An island without a drawing (Kahdhoo, Maandhoo) gets one, in the right place at once. The file with all islands does not go back in, and the app says so. A text in the file needs its own `transform`, as Illustrator writes it: a `transform` on a group around it is not read.
- **One land colour:** `openmap.js` has `ground`, `sand` and `edge` now, from `open-map/clean.geojson`. Buildings, inner greens, pitches and sand patches are gone, and with them the credits of Microsoft and Google Open Buildings.
- **Drives correct open roads** (`openShape` in `measure.js`): the open roads are lines (`streets`). A driven road within 22 m that runs the same way pushes the open road to where someone drove, 2 m for every drive, 20 m at the most. What is near goes along, less and less over 60 m, so crossings stay together. That driven road is then not drawn a second time. Nothing is changed in the data: without the drives the road is back. The public does not get drives on an island with houses that is not open yet, so there it sees the open road as it was.
- **Driving data:** "Collected until now", "Download the driving data" (`GET drives/file`, right `map`): GeoJSON with every drive and its seconds, the roads (first shape and now), the drawn blocks and the moves. No names of people.
- **Words:** while driving over a road that is on the map the app said "Nothing new is drawn", and he thought that nothing was collected ("why does it says nothing new to draw? i thought it was collecting data"). It says "Collecting" first now.
- Tests: `tests/islefile.py`, `tests/openroads.py`, both after `islands.py`.

## Built in 2.7.1: the causeways, and drives that shape them
"draw the causeway, you can update how it shapes and connecting points as i drive with collect map data on" (28 December 2026, with a picture of the gap between Fonadhoo and Kahdhoo).
- In 2.7.0 the open roads vanished as soon as someone zoomed in: two lists in `map.js` had the same name. `tests/causeway.py` looks at the colour of the map along both causeways at three zooms.
- The two causeways are lines of their own in `openmap.js` (`ways`), on a strip of sand. `alongDrives` (`measure.js`) lets them follow the driven road beside them, up to 60 m, and brings them back to their own shape where nobody drove.
- A driven road takes its shape from all drives over it (`better` in `drives.js`, `betterRoad` in `measure.js`): the middle between both directions, within 25 m. The first shape stays in `driven_roads.first` (`015.sql`), and it is worked out again when a drive is removed.
- Test: `tests/causeway.py`, after `islands.py`.

## Built in 2.7.0: the four islands look like Fonadhoo
He tapped "Build" on "Build the four islands to look like this sample?" (28 December 2026, sample `gan-map/7 Four islands in Fonadhoo style.jpg`).
- **The open map** is `main-app/app/public/openmap.js`: beach, two kinds of shallow water, trees, roads with names, houses, piers, harbours and the airport of all four islands, in latitude and longitude. `tools/openmap.py <project files>/gan-map` makes it (needs shapely). It may be in this public repository: it is open data (ODbL), and it stays apart from his houses and drives. Names of buildings are not in it, and words that nobody may see without signing in are left out. Kahdhoo is written his way.
- **Drawn** by `openLand` in `map.js`, under the drawings, in the colours of Settings, Map colours. Where a drawing is, it wins: Fonadhoo covers it with its own land, and every plot of another drawing has a white edge of 9 m. No open road names inside a drawing. Only when Fonadhoo has its place; otherwise the map looks as before.
- The open roads are **only a picture**. Directions do not use them, and "Collect map data" does not count them as drawn: a drive there still makes a new road.
- **Credit**: "© OpenStreetMap" stands on the map, bottom left, and leads to the licence. "and others" beside it opens the whole list, also for people without an account. Also in Settings, Islands, and small on the pictures of shared links. Never take it away.
- **Better first places for Gan** (`betterGan` in `islands.js`, setting `gan` = 2): the wards are placed by the open roads. An update moves a ward only when it has no points and still lies exactly where the app put it. Thundi about 5 m, Mukurimagu 7 to 25 m off (was about 100), Mathimaradhoo 30 to 60 m off in parts.
- Test: `tests/openmap.py`.

## Built in 2.6.0: driving draws and corrects the map
"yes. build" (28 December 2026, in the Gan chat) and "Build" on the card for "drives that correct the map". What he asked for:
- **Driving the roads through the islands**, second half of "yes. build" (28 December 2026, in the Gan chat). One drive draws the road over the causeways, its ends join the nearest road of each island, directions go across. No trees or roads of the empty areas. The six words that may be names of people stay off the map until he says yes. Everything about the drawings: `design/notes/gan-map.md` on `claude/project-thread-gt4itl`.
- **Driving where a map is drawn already** (goes into the second update). His words (28 December 2026): "i do not want it to draw if i'm driving through a place where it has a map drawn already. but the app can use its data to understand more about how wide the road is and anything that can be useful to complete the map." Sample: `design/samples/drive-on-the-map.jpg`. The width is measured between the blocks of his drawing, a phone cannot measure it.
- **Drives that correct the map.** His words (28 December 2026): "about drawing the map with me driving, i think we can use this for other things, not only draw blocks. we can use this datas to adjust the blocks and correct positioning. only when it has enough data to move a block slightly. not for a dramatic change quickly. it can collect datas that can be useful except drawing only". So: every drive is kept as data, also where a map is drawn. The app compares the middle of the driven line with the middle of the road between the blocks. Only when several drives on several days agree does a block, or a whole drawing, move a little (a few metres at the most in one step), with a list of what moved and Undo. One drive never moves anything. Other uses: the road width, one-way streets, roads without a name, closed roads, how fast people go. Belongs to the driving update, after 2.5.0. Sample: `design/samples/drives-correct-the-map.jpg`. Proposed there: at least 6 drives on 3 days, in both directions (people drive on the left, so one direction alone is always beside the middle), half a metre at the most in one step, Undo, a switch, and a whole drawing moves only when he says so.
- **The road from Fonadhoo to Gan.** His words (28 December 2026, in the Gan chat): "gan and fonadhoo are connected through a causeway, so i can drive in empty area (where there is no map drawing) you can do the drawing and connect them." So all islands lie in one world and can be seen together, Collect map data also writes down one road outside every drawing, its ends join the nearest road of each island, and directions go across. He corrected it (28 December 2026): "no it is not a causeway from gan to fonadhoo, let me show you some photos from google maps. its 4 island (Fonadhoo - Kahdhoo - Maandhoo - Gan)". So four islands in a row, joined by road. An island must be able to exist without a drawing (Kahdhoo and Maandhoo have none yet), and one drive can pass through several islands. First the islands and their points (2.5.0), then this. He said "build", see above.

How it works:
- **A drive** (`collect.js`, mode Collect map data) is sorted by `drive.js` (`sift`): no map within 40 m = a new road for everyone, a map = only checks, a road that was driven before = nothing. Nothing is saved before the page "What this drive found". Tables `drives` and `driven_roads` (`014.sql`), both in latitude and longitude. The third number of a place in `drives.track` is the second of the drive.
- **Roads for directions only** (`seen` false): a road at the edge of a drawing that `road.js` does not know. Not drawn.
- **Directions between drawings:** `links.js` joins the ends of driven roads to the roads of a drawing (up to 96 m) and to each other. Long ways are told in minutes by motorbike, with the real speed of the drives (`drive_speed`) once 3 km are known, else 330 m a minute.
- **The public** sees driven roads, but not the parts on an island that is not open. Drives and what they found need the right `map`.
- **`learn.js`: what all drives say together.** Plots that touch are one block (gaps up to 1.5 m). Between two blocks the app compares the driven line with the middle. The mistake of a phone is nearly the same during one drive, so it is taken out per drive. People drive on the left, so a road counts only with both directions. Then it looks for the few blocks that explain what is left (`blocksOff`). A road alone cannot tell which of its two blocks is off, then the app asks to drive the other roads too.
- **A block moves** after 6 drives on 3 days or more, when it is off by 0.8 m or more and that is very sure (`RULE`), by half a metre at the most, never two neighbours at once, never so that a road gets under 3 m, and 3 m in all. The next step needs 2 newer drives on a later day. With a normal phone it really takes about 10 to 20 drives around a block. Roads under 6 m wide are not used.
- **A whole drawing** (1.5 m or more) moves only when someone says so on the page. A new map point afterwards places that drawing from its points again.
- `nudge` in `islands.js` moves the plots, their lines in the drawing, doors, businesses, waiting corrections and parts, and tells modules `map.moved`. Road names stay. Everything is in `map_moves` and can be undone; what was undone stays until someone lets it move again.
- Another drawing of Fonadhoo from Map file starts without the moves.
- Tests: `tests/drive.py` (42), `tests/learn.mjs` (42, needs `FM_DATA`), with invented drives. **Not tried with real drives.**

## Built in 2.5.0: four islands on one map
"yes. build" (28 December 2026, in the Gan chat).
- **One world.** The numbers of Fonadhoo's drawing are the numbers of the whole map. Every other drawing (table `drawings`, `013.sql`) has `place` (its sheet on the world) and `q` (its sheet on the map). Its plots are kept in `plot_shapes` in map numbers. When a point is added or removed, or Fonadhoo gets another place, `moveDrawing` in `islands.js` moves everything on it: plots, doors, businesses, corrections, splits, road names, closed roads. Modules hear `map.moved`.
- **Points** (`place_points.drawing_id`, null for Fonadhoo): the drawing under the pin gets the point. One moves, two that are more than 60 m apart also turn and resize, with four a wrong one is found and not used. Typed coordinates must be near the island.
- **Gan** comes in with the update from `gan.json`, once, when Fonadhoo has a place (`seedGan`). That file is not in this repository. Since 2.7.0 it is placed by the open roads, see there.
- **The public** gets nothing of an island until "Show to everyone" is on (Settings, Islands). `SHOWN` in `islands.js` is the condition. Gan starts hidden.
- Coast and reef: `islands.json`, from Sentinel-2. Used for names, the menu and maps where the open map is not shown.
- Each island rests at its own angle, so that it looks straight on the screen (`rest` in `map.js`).
- Not in it: PDF drawings (only SVG), lists of meters for Gan (Meter reading does not ask for the island yet), the map file as SVG for other islands than Fonadhoo.
- Test: `tests/islands.py`, 99 checks with an invented island.

## Built in 2.4.0: drawing a block by driving (first test)
His words (28 December 2026): "can you make a way to draw the map inside it, maybe i can drive across the blocks and then it draws the block?", "when i open the map and drive when im in data collection mode it should use the data and draw. but only when im in it", and then "i'm in a location that the map is already in it but lets see if you can draw it. i can always correct the corners and shapes on a computer".
- Mode **Collect map data** (Map group, right `map`): `public/collect.js`. Start, drive around one block, Finish, move the corners, Save. The drive is written down only after Start. It stays in `localStorage.drive` until the block is saved, so nothing is lost when the app closes.
- `public/block.js`: only the calculating, in metres (`trace` the road lines from a shaky drive, `inset` half the road width to the inside). Test with 840 invented drives: `node tests/block.mjs`. With a GPS error of 2.5 m each way the worst corner of a block is about 6 m off.
- Table `drawn_blocks` (`012.sql`), `blocks.js`: corners and drive in latitude and longitude. **It is a trial: the blocks lie beside the map and change nothing on it.** To do when he likes it: put such a block on the map, divide it into houses, and use it for an island without a drawing.
- Not from Google Maps: its terms do not allow drawing from it.
- Test: `tests/collect.py` (pretend drive, phone and computer, rights).

## Built in 2.3.1, as he asked for it
**No more question about motion on an iPhone.** His words, with a picture of the iPhone's "Motion and Orientation" question: "it is still asking this". He chose "Build: turn by the way I move" (28 December 2026). An iPhone keeps that answer only until the app is closed (WebKit holds it in memory, `WebDeviceOrientationAndMotionAccessController.cpp`), so the app cannot save it. The location button now follows and turns by `coords.heading`, or from one place to the next when the phone does not say it (`moving()` in `where.js`). Standing still, the map stays as it is. The button "Turn with the compass" (`compassButton()` in `turn.js`) is the only thing that asks. Android phones have no such question and use the compass as before. Sample: `design/samples/turn-without-asking.jpg`. Test: `tests/turn.py`, with a pretend iPhone.

## Built in 2.3.0, as he asked for it
**Clear names in the menu.** His words: "menu names should be self explanatory, or keep a small description under the tab name. but i should be able to change the description and what name it shows", then "now build". Every line of the menu has a small description under it. Settings, Menu names (right `settings`): tap a line, write another name or description, hide the description, or go back to the first ones. "Names" became "House details", because people who may not edit can open it too.
How it works: `public/menu.js` (`called`, `keyOf`) and `menu.js` on the server, setting `menu_names`, kept by `<module>/<id>`. Modules bring `about` and `id` (module kit 1.3.0). People who are not signed in get only the words of the lines they have, never those of a module. Test: `tests/menu.py`. Picture: `design/samples/menu-names.jpg`.

## Built in 2.2.1, as he asked for it
**The map turns while it follows.** His words, with a picture of the first tap on the location button: "when it follows rotate the map towards the pointing area", then "build". One tap on the location button now follows and turns together, the next tap stops and makes the map straight (`come()` in `turn.js`, `withMe()` in `where.js`). A phone or computer that does not say which way it points only follows. An iPhone is asked for the direction right at the tap. After "no" the app says how to change it. Moving the map by hand stops it, and then the GPS may rest again. The first time someone opens Read, the map still follows straight; one tap turns it. Sample: `design/samples/map-turns-with-you.jpg`. Test: `tests/turn.py`. Offered, he did not take it: keep the house names upright while the map is turned.

## Built in 2.2.0, as he asked for it
He said "good" to 1 to 3 as one update, chose "A: soft lines" for 4, and "start the build" for all of it (28 December 2026).
1. **Open closer in.** His words: "make the default view to be around this much", with a picture of his phone: house names readable, zoom 1.7 (`view.k`) instead of .32 on a phone and the whole island on a computer. Sample: `design/samples/open-closer.jpg`. Opens where the person stands when location is on and they are on the island, otherwise in the middle of the named houses (about 5040, 5545). Same zoom on phone and computer, signed in or not. The button for the whole island stays. A link to a house still opens that house.
2. **"View", the same for everyone, with a smaller window.** His words: "change this to view and the view should be same for public and signed in. no one can edit the names in view mode, but this can be useful in view mode" ("Explore" and "Do you know this house?" circled), and "i think the popup is still big for phones". Sample: `design/samples/view-mode.jpg`. The mode Explore is called View. Its house window and its search show a signed-in person only what the public gets: name, direction, share, businesses that are public, "Do you know this house?" or "Suggest a correction". Details, Edit, Add a business and businesses that are not public are in Names; meters are in Meter reading. A person who may see details but not change names can open Names to look only. The hooks `quick`, `rows` and `house` of modules are no longer drawn in View (kit change: tell the Meter reading chat). Window on a phone: 248 wide instead of 312, buttons stay 44 high for fingers.
3. **Download the map as an SVG with layers.** His words: "make the svg file downloadable. for me. (admins only) and keep the map on a separate layer, address on a separate layer, meters on seperate, and each cables on separate". Sample: `design/samples/svg-layers.jpg`. A button in Settings, Map file. Layers, from below: Map, Road names, Addresses (English and Dhivehi, real text in Faruma), Businesses, Meters (a mark for the kind and the number), Electricity, Fiber, Water, Sewerage. Same size as his drawing. Rights are per person, so this is a new right "Download the map file"; from the start only the account that always keeps all rights has it. The server also checks `meters` and `seelines` for those layers, writes the download in the history, and sends no owners, contact numbers or sample lines. Modules give their own layers (kit change: a server hook, for Meter reading and Cables). Cable layers have the names that the upload already reads, so a changed file can go back in; the upload must then skip Addresses, Road names, Businesses and Meters, or their marks would be read as plots.
4. **Colours that look like a map.** His words: "can you make some color adjustments to this to make it look like a map?" Sample: `design/samples/map-colors.jpg`, A with soft lines or B with his dark lines. Sea `#a5d8e8`, shallow water `#b5e0ec` and `#c8eaf0`, sand `#f0e2bd`, roads white, plots `#f4efe3`, green `#a8cf8f`, fields `#cfe6b4`. This would replace the rule "white background"; every line of the drawing stays where it is. The coast is not one line in his drawing: it was found from the lines, the green and the plots by filling the sea from outside (script in `tools/land.py`, a trial). The basin with the long channel in the north is taken as the harbour, so it is water. The colours would also go in the Map layer of the SVG.
5. **Lived in, under construction, empty plot.** His words: "i need to mark hoses that people live and houses that are under constructio, and empty land property (Falhu Goathi, ފަޅު ގޯތި)". Sample: `design/samples/house-status.jpg` (marks invented): a look on the map for each, words in the small window, three buttons in Names, and "Mark houses" to tap house after house. Not marked stays plain. His words after it: "i need it to be visible in the map. in this map look" and "show me a sample first". Second sample: `design/samples/house-marks-on-map.jpg`, 1 patterns or 2 plain colours (`#f6d3b0`, `#f6c563`, `#cfd8dc`). His answer: "no the orange and brown looks too saturated for the map". Third sample: `design/samples/house-marks-pale.jpg`, 1 warm and pale (`#f0e4d1`, `#f3eabb`, `#dfe5e6`) or 2 cool and pale (`#e6e3d3`, `#d8e3ea`, `#fdfdfb`). The old private detail "Status" (Occupied, Empty, Under construction) becomes these marks, its answers stay. Asked: does the public see it, or only people who are signed in. Until he says so: staff only, with a switch.
   Built with 2 cool and pale: `mark` in `addresses` (`011.sql`), `PUT marks`, `colors.js`, "Mark houses" in Names, a list of the colours on the map, a switch in the layer menu and one in Public map (off from the start). He did not say if the public should see the marks.
6. **Changing the colours himself.** His words: "make the colors it changeable for me (admins only) i really like this map". Settings, Map colours, right `settings`: eight colours of the island and three marks, with a small picture, and "Back to the first colours".

How it works: `coast.js` finds the land from the drawing once for each drawing (setting `coast`), the harbour is water. `map.js` draws sea, beach, land and plots under his lines. `svg.js` makes the file, right `mapsvg`; `mapscan.js` leaves the app's own layers out when a file comes back. "View" has nothing of the modules; their lines are on the full card in Names.

## Built in 2.1.0, as he asked for it
The wishes and his own words, kept as the reason why it works like this. Where the program differs, the program is right: there is no choice "No meter of its own" (he said a business without a meter simply has none).
1. **Businesses in a house.** A house keeps its own name and can hold several businesses, each with a name in English and Dhivehi, a type (shop, café, restaurant, other), hours, phone, its own meter if it has one, and "Show to the public". He wants a business to be **public as soon as it is added** (name, type, hours, phone); the switch is on from the start and can hide one. The form says that everyone can see the phone number. Shops that are already in the app keep their setting. Adding one starts with **where it is**, like Set map position: the pin stays in the middle and the map moves under it, for a corner, one side or anywhere in the house. Or "The whole place": the area, or several areas together, gets the colour of the business. Directions to a business lead to its pin; the door of the house stays private. The name stands beside the sign, on the inner side of the house. **Entrance** (his wish, for people who use directions): after choosing the whole place for a business, and after making or joining a whole-block address, the app asks "Where is the entrance?" with the same pin. It can be skipped and added later. Directions end there. The door pin that already exists is used for this. Small signs on the map, a list "In this house" on the house card, found by name and by type, also under the filter "Shop or business". **Common name** (his wish: "there are businesses that have common names people use rather than actual business name"): one box, one or more names, English or Dhivehi. Never drawn on the map; search finds it ("Also called ...") and directions, call and share work from there. Public when the business is public. **Meters of a business:** "businesses have meters too. but not every business": none, one or several, chosen from the meters of the house or added new; no "No meter" choice on the screen, he just does not add one; a business without a house keeps its meters on its own place. A meter counts once, never for the house and the business both. The public never sees the house's owner, details or meters, or a business that is not public. Sample, shown but not yet approved: `design/samples/businesses-*.jpg`.
2. **Split a block.** Some blocks were divided by the owner and are registered under different names. In Names: tap the block, Edit, "Split this block". Each line is drawn with the pin, one end and then the other; ends stick to the edge, a corner or an earlier line, so a T shape works. Then one row for each part: English and Dhivehi name. Part 1 keeps the id, meters, readings and details of the block; meters can be moved to another part afterwards. It can be joined again. The parts are new areas with their own shape, so a new drawing (SVG) must not lose them. Sample: `design/samples/split-a-block.jpg`.
3. **Two forms: address and meter.** His words: "address doesn't have a contact number, but meter can have a contact number". The address form has names, category, plot and owner. Each meter has its own form with its own contact number, only for people with the right to see details, and the house card shows a call button for each meter. Contact numbers already saved on a house are copied to its meters and never deleted; a house without meters keeps showing its number until the first meter is added. The meter half is built in the Meter reading module. Agreed with its chat, for **kit 1.1.0** (main app 2.1.0, installed first): `app.houses.contacts(t)` and `contactOf(t, id)`; a screen hook `rows` for the house window in Explore, drawn by the main app and also used for the businesses; and `"keeps": ["contact"]` in module.json, which closes the contact number on the address while that module version runs. Sample: `design/samples/address-and-meter.jpg`.
4. **Names and roads from his PDF** (LUP chart, December 2026). His words: "can you get the names from this map and add to the map that i have?", "there is road names too". Sample: `design/samples/names-and-roads.jpg`. The names were read from the PDF and put on the right area; the Excel file is in the project files, `names-from-pdf/`, not here. To build: "Import houses" also takes a column "Area" (`p0001`), and has "Only fill in what is empty" switched on, so a name he typed is never replaced. His rule: "i don't want to replace my chart. and i don't want to replace any names that already exist". So the lines, plots and colours stay untouched, no existing English or Dhivehi name is ever overwritten (also where the PDF disagrees), and a preview lists what will be added before it is saved. Road names are new: English and Dhivehi, drawn along the road, found by search, public, changed in Names. The PDF also has people's names on newer plots. Those are personal: never a public name, never in this repository. They only go in the private Owner detail, and only if he asks.
5. **Same name, spelled differently.** His words: "when you think there are same names with some spelling mistake. make show it in address list as a filter so i can merge it into one". Sample: `design/samples/same-names.jpg`. A filter "Same name" in the Houses list shows pairs that look alike (English or Dhivehi, a letter, a space, aa or a). Merge: he picks the right spelling, everything of both moves to one house with its place, the other spelling stays findable, and Undo. "Not the same" is remembered. Two names that each have a place: both places stay and become one address (joined). The app never merges by itself. The matching, merging and undo belong to the main app (`houses.js` has `far`, `alias`, `assign`), offered to modules through the kit; the Houses list is in the Meter reading module. Needs the right to edit names.

---

# 8. Files and pictures the owner needs to send along

**Needed**
1. `FonadhooMap-handover.zip`, this package
2. `Fonadhoo_LUP_copy.svg` (25 MB), the original drawing. The app has its own copy of the lines, but the original is needed for a new drawing.

**Useful**
3. `Fonadhoo_LUP_copy.ai` (73 MB), the Illustrator original
4. `FonadhooMap-update-1.9.0.zip`, the version he has now
5. `FonadhooMapSetup.exe`, the Windows installer. It installs version 1.0, then the update. Its database and Node program are too large for this package.
6. The photo of the printed pre-reading list. It has names and phone numbers of people, so send it only if a real list has to be tested.

**When he has them**
7. The pre-reading list as Excel
8. 10 to 20 photos of real meters, electricity and water, some in bad light
9. The SVG with the underground lines

**Do not send**
- Passwords, the Cloudflare token, or the move command
- The electricity bill. Everything needed from it is in section 5.
- A copy of the database, unless something is broken. It has personal details.

## Ideas for the next module kit (nobody asked for them yet, not built)
- An event when a house gets another name. Meter reading 1.7.0 looks at the history every 5 seconds instead (`printed.js`, `watch`).
- From Cables 1.2.0, see `modules/cables/README.md`: the road finder in `kit.js`, more icons, mouse move and double click while `app.busy` is on, a thinner line in `lines()`.

## Noted for the next build (do not build until he writes "build")

- **Meter numbers read on the phone.** His words: "keep it noted for next build" (2 January 2027). The phone reads the number in the browser, also without internet; each phone downloads about 5 MB once. If it is unsure, PaddleOCR on his server checks it when there is internet; without internet the person types it. A person still confirms every number. Photos of paper lists stay on the server. So far tried only on a computer with 3 drawn numbers, not on a real phone or real meter photos: he tries it on his iPhone before anyone relies on it. The plan is section 22 of `modules/meter-reading/WISHES.md`, commit b07b9bb on `claude/project-thread-ox26jr` (merge it with that build). Two parts are in the main app: the security header of the page must allow WebAssembly, and `sw.js` needs an own cache for the reader files, so an update does not download them again. It belongs to the Meter reading module.

## Said "build", being built
Nothing now.

## Offered, waiting for his answer
- **He wrote "build" to all of these on 29 December 2026. One update each, in this order:** groups with rights by island (built, 2.13.0), faster loading (built, 2.14.0), the statistics dashboard (built, 2.15.0), protection against copying and printing (built, 2.16.0), the editing tool "Edit the map" (built, 2.17.0). The order was changed on 29 December because the app loaded slowly and he asked for the dashboard twice. Notes and pictures: `rights-by-group/`, `edit-the-map/`, `statistics/` in the project files (`BUILD-NOTES.md` in each).
- **No copying of the map.** Built (2.16.0). (Dark mode "Dusk" was before it; "cancel dark mode for now", 29 December 2026. Notes: `dark-mode/` in the project files.)
- **(Built in 2.21.0.) Top and bottom buttons on the phone. It was: NOTE ONLY, he said "dont start to build yet, take notes"** (30 December 2026, 00:06 his time). His words: "change these icons places, catogery icon in a circle would look good whre sign in person is". His marked picture: "Categories" becomes a round button with only an icon, top right, where the account circle is now; the account circle goes to the left end of the search bar, where the menu button (four squares) is now. Open question: where the menu button goes. Suggested to him, not answered: a tap on the account circle opens one menu with the account in it. More notes may come.
- **"Split a block" in the menu.** His words, with a picture of the Map group: "add a block spliter mode here" (28 December 2026). Sample: `design/samples/split-a-block.jpg`. A mode under Map: tap a block, then the same steps as "Split this block" in House details (`splitBlock` in `areas.js`), then the next block. Right `edit`. Waiting for "build".
- **Draw the map by driving.** First test built in 2.4.0, see above. His words: "can you make a way to draw the map inside it, maybe i can drive across the blocks and then it draws the block?" (28 December 2026). Sample: `design/samples/drive-a-block.jpg`. Drive around a block, the app makes the lines straight and puts the block inside the roads, corners can be moved, and the wall lines are drawn by hand with what "Split this block" does. A phone is about 5 metres exact, so roads and blocks work, walls between houses do not. The screen must stay on. A road that was driven before is used again, not drawn twice. Most useful for a new island, which needs more locations first. Then he wrote: "that's correct, when i open the map and drive when im in data collection mode it should use the data and draw. but only when im in it. and you can reference it from google map". So it is a mode of its own, "Collect map data", and nothing is recorded outside it: `design/samples/collect-map-data.jpg`. Google does not allow drawing from its map or pictures (Maps Platform terms, 3.2.3 (c): no tracing of roads or building outlines). Esri World Imagery may allow it, to be checked in its terms first. Not built, waits for "build".
- **A limit for people who are not signed in.** His words: "can you add a limit to every device? i understand that they can use another browser but they will run out of it. i'm gonna give unlimited usage for people signed in (for now)", "i do not want to set a time frame but how many times they close and open, and all that. so someone can use it to find a direction and follow. i do not want to limit it. i want it to people like delivery person, they can't be using it for free" (28 December 2026). Offered: count each new place (advised), each opening, each direction, or both. A direction that was started never stops. The number is set in Settings, the server counts per device, not by internet address. He chose "Each time they open the app". Sample sent: `design/samples/free-uses.jpg`. Offered details: opening again within 5 minutes is the same use (an iPhone reloads pages by itself), coming back to an open map after 30 minutes is a new use, but never while a direction is followed; the last 5 uses are told; at the end the map stays behind a box with Sign in and Call. The server must refuse too, not only the screen. Then: "that looks good but add an option to add the texts too": a page Texts with the note, title, message and call button, a preview and the first texts back (no "council" or "meter reading" in them, the public reads them). He asked what else can tell devices apart: advised a saved mark only; phone details and internet address can block the wrong people; a phone number with an SMS code is the strongest, for later. Not built, waits for "build".
- He asked (28 December 2026): "can you remember when a device allowed location use and not prompt to allow again and again when they open it?" The app remembers it already; the question that comes back is from the iPhone. He got the steps (Website Settings, Location, Allow). Offered: the app shows these steps once by itself when the phone asks again. First a sample picture, then "build".
