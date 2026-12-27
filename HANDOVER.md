# Handover: Fonadhoo address map

Written 27 December 2026, 18:00 Maldives time. Latest version given to the owner: **1.9.0**.

Start here, then look in the folders:

| Folder | What is in it |
|---|---|
| `CLAUDE.md` | The short rules. Claude Code reads it by itself. |
| `code/app` | All the latest code, complete |
| `code/windows` | Windows start program and installer script |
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
| Owner (all rights) | Everything, also people, settings and updates |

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
- It must look like his SVG: own lines, white background. The default view is always his drawing, never Google.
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
- Set per person with switches. Nobody can give a right he does not have. One account always keeps all rights.
- The 16 rights: `details`, `edit`, `import`, `photos`, `addphotos`, `meters`, `addmeters`, `read`, `check`, `assign`, `people`, `map`, `lines`, `fields`, `history`, `settings`.
- Names (`edit`) and meters (`addmeters`) are separate modes and separate rights.
- Some rights need another one: `addmeters`, `read`, `check` and `assign` need `meters`; `import` needs `details`.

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
| Fixed groups of rights (viewer, editor and so on) | No, rights per person |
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
**Phone (under 900 px wide)**
- Search bar on top: menu on the left, account on the right. Category chips under it.
- Round buttons at the bottom right: layers, location pin, whole island. A compass only while the map is turned.
- Explore: a tapped house opens a small window beside it. Details, meters and readings open as a card from the bottom. Pull it down to close.
- The menu slides in from the left with the modes on top: Explore, Names, Meters, Read, Check, Set location. Then the pages.
- Pages such as Houses, People and Settings fill the screen with a round back button.
- Setting a place: the pin stays in the middle and the map moves under it.

**Computer (900 px and wider)**
- The menu is a panel on the left, 290 px, and can be hidden.
- The house card is a panel on the right, about 372 px.
- Extra buttons: plus, minus and rotate. The mouse wheel zooms. Shift and drag, or the right button, turns the map.
- Pages are one column in the middle.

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

- **The map:** the owner's own land use plan, `Fonadhoo_LUP_copy.ai` and `Fonadhoo_LUP_copy.svg`. The areas were found from its visible lines, and the names from its text (`code/app/mapscan.js` does this for every new SVG).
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
- **Photo reader:** PP-OCRv3 models and ONNX Runtime, see `code/app/ocr/NOTICE.txt`.

---

# 6. The code

The complete code is in `code/`. It is about 40 files of plain JavaScript, so it is not pasted here. Outside libraries are not in the package; `npm ci` gets them from `package-lock.json`.

**Two small changes are in this code but not in the 1.9.0 that he has.** Both belong in the next version:
1. `prelist.js` and `ocr/read.mjs`: a contact number with a small gap in a photo could stay in the house name. Now it is recognised, and a name with 4 or more digits together must be checked.
2. `prelist.js`: an example in a comment held a real house name and phone number from his list. It is replaced with an invented one.

## Server, in `code/app`
| File | What it does |
|---|---|
| `start.mjs` | Starts the database and the app |
| `server.js` | Web server, sign-in, houses, meters, people, import, settings, updates |
| `db.js`, `001.sql` to `008.sql` | Database and its changes |
| `rights.js` | The 16 rights |
| `readings.js` | Readings, fixing, late readings, checking, Excel |
| `lists.js` | Reading lists |
| `prelist.js` | Pre-reading list, Houses, putting houses on the map, named lists |
| `ocr/` | Reads text from a photo |
| `places.js` | Categories, joined places, public switch |
| `fixes.js` | Requests, doors, closed roads, shops, location points |
| `photos.js` | House photos |
| `lines.js` | Underground lines, scale, position on the world |
| `maps.js`, `mapscan.js`, `scan-child.js` | New map drawing: read, check, publish, versions |
| `share.js` | Link pictures |
| `tunnel.js` | Cloudflare tunnel |
| `move.js` | Move to another server |
| `xlsx.js` | Writes Excel files |
| `linux/` | Installer, helper `laamumap`, start program for the container |

## Phone and browser, in `code/app/public`
| File | What it does |
|---|---|
| `app.js` | The main screen, modes, cards, menu, people, settings |
| `map.js` | Draws and moves the map |
| `ui.js` | Icons, buttons, pages, sending |
| `read.js` | Reading, lists, waiting list without internet |
| `houses.js` | Houses, upload and check a list |
| `pages.js` | Lists, photos, settings pages |
| `ask.js` | The pin, requests, closed roads |
| `pop.js` | Small window beside a house |
| `history.js`, `bill.js` | Old readings, bill amount |
| `where.js`, `turn.js`, `place.js`, `corner.js`, `geo.js` | Location, compass, Set location |
| `road.js`, `way.js` | Directions |
| `layers.js`, `gframe.js` | Layers, Google, underground lines |
| `sw.js`, `old.js` | Saves the app on the phone |
| `app.css`, `index.html` | Looks and start page |

## How it runs
- `launch.mjs` starts the right version, saves a copy of the database before an update, and goes back if the new version does not start.
- **Container:** program in `/opt/laamumap`, data in `/var/lib/laamumap`, updates in `/var/lib/laamumap/updates/VERSION`, service `laamumap`. Commands: `laamumap status`, `restart`, `log`, `reset-admin`, `switch`.
- **Windows:** program in `%LOCALAPPDATA%\Programs\FonadhooMap`, data in `%LOCALAPPDATA%\FonadhooMap`.
- Reading a photo takes about 20 seconds and needs about 600 MB of memory for a moment.

## Addresses of the server program
| | Address | Right needed | File |
|---|---|---|---|
| POST | `/api/corrections` | everyone while the public map is on | fixes.js |
| POST | `/api/corrections/photo` | everyone while the public map is on | fixes.js |
| GET | `/api/corrections/no/(\d{6})` | everyone while the public map is on | fixes.js |
| GET | `/api/corrections/photo/([0-9a-f-]{36})` | edit | fixes.js |
| GET | `/api/corrections` | edit | fixes.js |
| PUT | `/api/corrections/(\d+)` | edit | fixes.js |
| PUT | `/api/roads/(\d+)` | edit | fixes.js |
| PUT | `/api/address/(p\d+)/door` | edit | fixes.js |
| GET | `/api/way/(p\d+)` | everyone while the public map is on | fixes.js |
| PUT | `/api/address/(p\d+)/shop` | edit | fixes.js |
| GET | `/api/points` | map | fixes.js |
| POST | `/api/points` | map | fixes.js |
| PUT | `/api/points/(\d+)` | map | fixes.js |
| POST | `/api/lines` | lines | lines.js |
| PUT | `/api/lines/(\d+)` | [lines, map] | lines.js |
| GET | `/api/lines/removed` | [lines, map] | lines.js |
| PUT | `/api/place` | map | lines.js |
| PUT | `/api/unit` | map | lines.js |
| PUT | `/api/samples` | [map, lines] | lines.js |
| POST | `/api/lists/preview` | [assign, read] | lists.js |
| POST | `/api/lists/save` | [assign, read] | lists.js |
| GET | `/api/lists` | assign | lists.js |
| GET | `/api/lists/(\d+)` | assign | lists.js |
| PUT | `/api/lists/(\d+)` | assign | lists.js |
| POST | `/api/lists/copy` | assign | lists.js |
| PUT | `/api/lists/own` | read | lists.js |
| POST | `/api/lists/own/copy` | read | lists.js |
| GET | `/api/lists/example.xlsx` | assign | lists.js |
| POST | `/api/mapfile` | map | maps.js |
| GET | `/api/mapfile` | map | maps.js |
| GET | `/api/mapfile/shapes` | map | maps.js |
| POST | `/api/mapfile/discard` | map | maps.js |
| POST | `/api/mapfile/publish` | map | maps.js |
| GET | `/api/mapversions` | map | maps.js |
| POST | `/api/mapversions/(\d+)/use` | map | maps.js |
| POST | `/api/photos` | [photos, addphotos] | photos.js |
| GET | `/api/photos/([0-9a-f-]{36})` | signed in | photos.js |
| GET | `/api/photos` | photos | photos.js |
| PUT | `/api/photos/([0-9a-f-]{36})` | photos | photos.js |
| POST | `/api/categories` | fields | places.js |
| PUT | `/api/categories/(\d+)` | fields | places.js |
| PUT | `/api/readingcolors` | [check, fields] | places.js |
| PUT | `/api/public` | settings | places.js |
| POST | `/api/many` | edit | places.js |
| POST | `/api/places` | edit | places.js |
| POST | `/api/places/(p\d+)/split` | edit | places.js |
| POST | `/api/prelist/read` | [read, import] | prelist.js |
| POST | `/api/prelist/check` | [read, import] | prelist.js |
| POST | `/api/prelist/save` | [read, import] | prelist.js |
| GET | `/api/houses` | meters | prelist.js |
| GET | `/api/prelist/waiting/(\d+)` | import | prelist.js |
| PUT | `/api/prelist/waiting/(\d+)` | import | prelist.js |
| PUT | `/api/houses/(p\d+)` | import | prelist.js |
| POST | `/api/houses/(p\d+)/assign` | addmeters | prelist.js |
| PUT | `/api/lists/named` | [read, assign] | prelist.js |
| GET | `/api/lists/named.xlsx` | [read, assign, check] | prelist.js |
| GET | `/api/month` | [read, check] | readings.js |
| POST | `/api/readings` | read | readings.js |
| PUT | `/api/readings/([0-9a-f-]{36})/fix` | read | readings.js |
| POST | `/api/readings/late` | [read, check] | readings.js |
| GET | `/api/readings/([0-9a-f-]{36})/photo` | meters | readings.js |
| GET | `/api/meters/(\d+)` | meters | readings.js |
| GET | `/api/checks` | check | readings.js |
| PUT | `/api/readings/([0-9a-f-]{36})` | check | readings.js |
| GET | `/api/readings.xlsx` | check | readings.js |
| GET | `/api/state` | nobody has to sign in | server.js |
| PUT | `/api/prefs` | signed in | server.js |
| POST | `/api/setup` | nobody has to sign in | server.js |
| POST | `/api/login` | nobody has to sign in | server.js |
| POST | `/api/logout` | signed in | server.js |
| POST | `/api/password` | signed in | server.js |
| GET | `/api/map` | everyone while the public map is on | server.js |
| GET | `/api/address/(p\d+)` | everyone while the public map is on | server.js |
| PUT | `/api/address/(p\d+)` | edit | server.js |
| PUT | `/api/address/(p\d+)/meters` | addmeters | server.js |
| POST | `/api/address/(p\d+)/meters` | addmeters | server.js |
| GET | `/api/metered` | [addmeters, assign, read] | server.js |
| GET | `/api/fields` | fields | server.js |
| POST | `/api/fields` | fields | server.js |
| PUT | `/api/fields/(\d+)` | fields | server.js |
| GET | `/api/users` | people | server.js |
| POST | `/api/users` | people | server.js |
| PUT | `/api/users/(\d+)` | people | server.js |
| GET | `/api/history` | history | server.js |
| POST | `/api/import/preview` | import | server.js |
| POST | `/api/import/save` | import | server.js |
| GET | `/api/settings` | settings | server.js |
| PUT | `/api/settings` | settings | server.js |
| PUT | `/api/internet` | settings | server.js |
| GET | `/api/internet` | settings | server.js |
| POST | `/api/move` | settings | server.js |
| PUT | `/api/signin` | settings | server.js |
| GET | `/api/logo` | nobody has to sign in | server.js |
| GET | `/api/options` | [settings, map, fields] | server.js |
| PUT | `/api/options` | settings | server.js |
| GET | `/api/gmap` | signed in | server.js |
| POST | `/api/update` | settings | server.js |

## The update key: read this before the first release
The app accepts an update from another computer only if it is signed with the matching secret key. **That key is not in this package on purpose.** It is only in the old workspace. The next Claude makes a new key once:

1. `cd tools && node key.mjs` makes `update.key` (secret) and `update.pub`.
2. Copy `update.pub` over `code/app/update.pub`.
3. Copy `tools/new-key.sh` and `update.pub` to the container. As root: `bash new-key.sh update.pub`. This needs access to the container console.
4. From then on, ZIPs made with `tools/make_release.sh` can be uploaded in the app as usual.

This was tested on a copy of the container. On Windows, an unsigned ZIP also works when it is uploaded on that computer itself, at `http://localhost:7080`.

Back up `update.key` in a safe place. Never put it in the project folder's history or in chat.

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

1.9.0 was tested on copies of the container and Windows, with older versions updating to it, a phone that had the old version saved, a broken update, and moving to another server.

## Not working, or not proven
- A crooked or blurry photo of a list can give a wrong number without a warning. In one test with a crooked photo it was one reading of 41. Straight photos of his real list had none.
- Not tried on a real iPhone: the compass, the pin, uploading a list photo.
- Not tried: the Cloudflare part of `laamumap switch`, and real Google Maps.
- **Not known: whether he ran `laamumap switch`.** Until then the Windows computer is the real one. Changes made in the container before the switch are lost. Both sides need the same version.
- **Not known: whether 1.9.0 is installed.**
- Water has no price, so it has no amount. Above 600 units of electricity there is no amount.
- The old tests in `tests/older` need a map that went through all versions and have fixed paths. Use them as examples.

## Waiting for him
1. An **Excel** version of the pre-reading list. It was tested only with files made here.
2. **10 to 20 real photos of meters**, for reading the number from the photo.
3. **Is the monthly fee paid for each Sub?** Now it is counted once per house, also when a house has two electricity Subs.
4. Water price, and the electricity price above 600 units.
5. Real underground lines, as SVG layers.

## Left to do, after he writes "build"
1. The two small changes in section 6 as version 1.9.1.
2. **Read the number from the meter photo.** The person always confirms or edits. An unsure number leaves the box empty. Sample: `design/approved-samples/photo-reading-sample.jpg`. Plan in the notes, item 11 after 1.7.1.
3. The monthly fee for each Sub, if he says yes.
4. Later: saved places, QR codes for houses, several islands under one address such as maps.laamu.mv with the island name as a setting ("Fonadhoo" is still written into the program).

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
