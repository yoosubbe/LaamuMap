<!-- The working notes, kept while the map was made, from version 1.1.1 to 1.9.0. Newest at the end. Names from the paper list are replaced. Paths such as look/ and win/ were in the old workspace. -->
# Notes for the next update
BUILD approved 26 Dec 23:29, with the "Better" look. Version 1.2.0.

Live: works over the internet at fnd.laamu.mv, on 1.1.1 (own lines visible in his iPhone screenshot, 26 Dec 2026).

## 1. Individual rights (approved)
- No fixed groups. Switches per person, as in the "Rights" sample screens.
- Addresses: see details, edit addresses, import. Meters: see, enter readings, check and correct. Admin: people, map, address details, history, settings and updates.
- Edit addresses needs see details + see meters. Enter readings needs see meters.
- Copy rights from another person. Give only rights you have. One account always keeps Manage people. Existing users keep their current rights.

## 2. Meter readings (approved, same update as rights)
- Photo, number, location, time. Several meters per house, once a month. Works offline, sends later. Monthly colours, checks, history, Excel export, Google Maps link.

## 3. Join areas into one place (new, 26 Dec)
- Admins and people with Edit addresses can select a whole block made of many small areas, such as the football ground, and make it one place.
- Example: football ground block below the green strip: pitch halves, goal boxes, centre circle, surround, left field, thin strip on top.
- Tap anywhere inside opens the one place; whole area highlights; SVG lines stay as drawn. Can be split again. Must survive a new SVG upload.
- OPEN: is the empty field on the left part of the football ground, or its own place?

## 4. Remove block numbers (new, 26 Dec)
- Remove block numbers (B-181 etc.) from house details, search results, edit form and import. No search by block.
- Keep the old values in the database, unseen, so it can be undone.
- Search result second line: Dhivehi name, or plot number if there is one. Several unnamed areas: show on map.
- Plot numbers stay unless he says otherwise.

## 5. Public map switch (new, 26 Dec)
- Switch in Settings: "Anyone can see the map without signing in". Off by default. Needs the Settings right; log changes in history.
- On: the site opens straight on the map, with a login icon in the search bar where the profile circle is. Off: sign-in page first, as now.
- Public visitors get map, search, English and Dhivehi names, plot number only. Server never sends owner, details, meters, readings or "not checked" marks. No editing.
- After sign-in, each person sees what their own rights allow. Sign out returns to the public map.
- Limit request rate for visitors; ask search engines not to index.

## 6. Smoother map (new, 26 Dec)
- Glide after a flick, slowing down gently; a touch stops it. Soft edge instead of a hard stop.
- Eased zoom for + and -, mouse wheel and double tap; pinch keeps gliding. Smooth fly to a search result (longer, zooms out a little for far places).
- Highlight fades in, house sheet slides up, names fade in when zooming.
- Must stay fast on an iPhone (test frame time with all lines): redraw a cached picture while moving, sharp lines when it stops.
- Respect the phone's Reduce Motion setting.

## 7. Side panel (new, 26 Dec)
- Phone: menu icon at the left of the search bar opens a panel sliding in from the left. Swipe or tap outside closes it. Replaces the menu page behind the profile circle.
- Computer: the existing left menu becomes this panel, with a button to collapse it so the map gets more room; remembers the choice.
- Contents: name, Map, Readings (month progress), Join areas, Import, Map file, People, Details, Settings, History, Password, Sign out. Show only what the person has rights to. Public visitors: map and Sign in.
- House details stay as they are: bottom sheet on phone, right panel on computer.
- OPEN: does he mean this menu, or a panel with something else (address list, house details)?

## 8. Modes (new, 26 Dec)
- Mode switch at the top of the side panel; current mode shown by a small coloured label under the search bar, tap to change. Only modes the person has rights for. One mode only = no switch.
- View (everyone, public too): tap = look only, no edit or reading buttons.
- Edit (Edit addresses): tap = edit form straight away; Join areas and Split; mark not a house. Unnamed / unchecked plots marked.
- Meter reading (Enter readings): plots coloured done / partly / to read; tap = the house's meters; next house to read; offline queue count.
- Check readings (Check and correct): flagged readings coloured; tap = photo, number, approve or fix; export.
- Map file, People, Details, Settings, History stay as pages in the side panel, not modes.
- Opens in the last mode used; public and new people start in View. Ask before leaving a mode with unsaved changes.
- Modes are only for the screen: server still checks the right on every action.

## 9. Link preview image (new, 26 Dec; picture made)
- /home/claude/og/Fonadhoo og image.png, 1200x630. Put in the app as /og.png with og:title, og:description, og:image (full https address from the internet settings), twitter:card.
- Must load without signing in, even when the public map is off. Holds no names or private data.

## 10. More modern look (new, 26 Dec)
- Style in /home/claude/look (all.py): deep green accent #0f7a55, floating translucent bar, rounded cards on pale green-grey sheet, line icons, green selected plot. SVG map itself stays exactly as drawn (white, own lines).
- Owner number is a tap-to-call button. Joined place must fill its whole outline, including the ring around the pitch (not an area of its own now).

## Public view, more rules (26 Dec, 23:23)
- Never show owner information to the public: no owner, owner number, details or meters, and no hint such as "more details are private". Public house card = English name, Dhivehi name, plot number if there is one. Server must not send the rest.
- Public also gets the side panel: Map, Share this map, Sign in. No modes, no admin pages.

## 11. Colour codes for categories (new, 26 Dec, 23:25)
- Every place has a category; its colour fills the plot under the SVG lines. Owner will send his own colour codes later: colours and names are data, editable in the app (hex code), not in the program.
- Starter list: House FFF3D6, Government office CFE0FF, Mosque BFEBDD, School FFD9B0, Health FFC9CF, Shop or business E3D2FA, Sports or park D3EDB0, Landmark FFE27A, Utility CBD5DC, Graveyard D9D0C4, Empty land FFFFFF.
- Page "Categories" for people with the Address details right: add, rename, colour, order, remove (places go to no category). Bulk: select many plots in Edit mode and set a category; also a column in Excel import.
- Legend button on the map, also for the public; tap a category to show only those. Category shown on the house card.
- Do not guess: only set categories for places whose name says it (mosque, masgid, school, play ground, grave yard, football); leave the rest without colour until set.
- Meter reading and Check modes use their own colours instead. Warn if a colour is too dark for the names to be read. Never colour alone: name in legend and card.

## 12. Modern zoom buttons (new, 26 Dec, 23:25)
- One slim floating see-through pill with thin + and - icons, same style as the search bar; soft press animation, hold to keep zooming, greys out at the limit. Above it: Colours (legend) and Whole island buttons. Moves up with the house card. Touch size at least 44 px, labels for screen readers.

## 13. Better UI (new, 26 Dec, 23:26; samples "Better 1-3", waiting for his answer)
- Replaces the item 10 look where different: menu icon left in the search bar (public too), category chips under it, slim tool pill (whole island, +, -), bottom card for a tapped place.
- House card: category icon, quick buttons (only for rights held), detail tiles, 6-month usage bars from zero. Public card: names, category, plot number only.
- Modes in a dark floating switch at the bottom instead of the side panel. Meter reading: progress ring, next houses list.

## 14. Reading colours only in Reading mode (new, 26 Dec, 23:28)
- Done / partly / to read colours and their legend show only in Reading mode. View, Edit and the public map always show category colours; no reading status there, and the server does not send it to the public.
- His sentence can also mean: the reading colour codes are changed only inside Reading mode. Do both: tap the legend in Reading mode to change the three codes (needs Check readings or Address details right; same for everyone). Starter: done A9E3C6, partly FFD873, to read FFFFFF.
- Check mode keeps its own red (FFB4A8) for doubtful readings, only in that mode.

# After 1.2.0 (user said "do not build yet", 27 Dec 00:19: only take notes until he says build)
1. Move the mode buttons (Explore, Edit, Read, Check) from the dark bar at the bottom of the map into the side panel; remove the bar.
   State: a first draft of this is in win/app (js, css, html, version 1.2.1). NOT tested, NOT packaged, NOT sent. Released 1.2.0 code is in win/rel.
   Draft also adds a small mode label at the top of the map with an x (own idea, ask/mention it).
2. Zoom buttons: remove them or make them compact (user, 00:20). Proposal: on phones remove + and - (pinch / double tap zoom), keep one small "whole island" button; computers keep a small + / -.
3. Phones: smaller font sizes and a compact UI everywhere (search bar, category chips, cards, side panel, pages, forms, buttons). Keep inputs at 16px (iPhone zooms in on smaller) and buttons easy to tap.
   Compact sample shown 27 Dec 00:2x (look/Compact phone 1-2.png); css draft in win/compact-draft.css (sample only, waiting for his OK / build).
   00:32: user LIKES "Compact phone 1" (map, side panel, house) = approved look. Page 2 redone in the same style, waiting for OK: mode label green (not black); reading colours done #b5dcf8 blue, partly #ffcfae peach, to read white; New reading opens as a card over the map with Retake/Location on the photo; Edit card uses grey boxes like the house card, meters as rows, Add a meter + Save side by side. (mock code: win/sample-page2.py). Still NOT to build until he says build.
4. App theme colours (00:34): he wants the THEME changed, not (only) reading colours. Sample "App colours.png": A Ocean blue #1560c4, B Lagoon #0a7a8a, C Violet #5146d0, D Black #1d2126. Waiting for his choice. If blue: pick Done reading colour so it does not look like the theme (keep green/yellow). Code: win/sample-themes.py. Also recolour app icon, theme-color, og image.
5. Link (OG) picture (00:35): no words about meter reading anywhere in the link preview (check title/description too), just the map with the icon, nice design. Sample "Link picture.png"; code og/new.py (A-D in each theme colour).
Still NOT to build until he says build.
   00:37: NOT purple -> C Violet is out. Left: A Ocean blue, B Lagoon, D Black (no violet tint in any theme). Still waiting for choice.
   More themes shown (App colours 2.png, win/sample-themes2.py): E Navy #143d6b, F Sky blue #0274b3, G Orange #b84e0a, H Coral red #c43d2f, I Olive #56701c, J Slate #435d70.
   00:40: THEME CHOSEN = J Slate #435d70 (values in win/sample-themes2.py). Use for app, icon, theme-color, og image. Reading colours proposal: back to green done / yellow partly. Not built yet.
   00:42: user APPROVED the Slate look (Compact phone 2, Link picture).
6. IDEAS ONLY, asked "what else can I share with public" (not chosen yet): road names; public places with phone/hours/photo; directions; my location; emergency + council numbers; notices; report a mistake. Switch per detail "Show to public", off by default, only for public places, never houses. Always locked: owner, owner number, registry no., occupied/empty, meters, readings.
   00:48 user said "ok build with what's pending" -> built 1.3.0 = items 1-5 + new reading card + edit card. Public extras (6) and "app checks his drive folder" NOT built: he has not chosen.

# DONE in 1.4.0 (sent 27 Dec): after 1.3.0 (delivered 27 Dec 01:01). Take notes, wait for "build".
1. 01:53 (screenshot from computer): map zooms out too far, island gets tiny. Fix: smallest zoom = whole island fits the free space (between side panel and card), for -, wheel, pinch, trackpad; recompute on resize / panel open; no empty space around. In map.js K0 = .05 is fixed -> make it the same "fit" as home(). When fully zoomed out keep the island centred.
Open ideas not chosen: public details 1-7; app checks drive folder.
2. 02:23: a READER can upload an Excel file with the addresses he must read this month; the app marks all of them for him; plus a List tab to see them as a list.
   Plan: own list per reader per month (others do not see it as theirs). Match by English name, Dhivehi name, plot number or meter number (reuse import/read-excel-file). Preview before saving: found / not found / same name more than once (he picks). Upload again = replace or add. New month = empty list, option "use last month's list".
   Read mode only: his houses marked on the map, others faded; colours done/partly/to read as now; progress counts only his list; Next houses from his list. Map | List tabs in Read mode: To read / Done, search, tap opens the reading card; works offline (saved with the map); upload needs internet.
   Phone + computer. Needs no new right (Enter readings). Must not show owner info unless he has that right.
   ASKED: may he also read houses not on the list? (proposal yes) ; may admin also upload the list for a reader? (proposal yes)
3. 02:24: use GOOGLE MAPS with his drawing. He moves/turns/resizes the map himself to match his drawing, then saves.
   Plan: "Match with Google Maps" page (right: Change the map). Google satellite below, his SVG on top half see-through; drag, turn, resize; fine-tune by 2-4 matching points (corner on drawing <-> same spot on satellite); Save + undo. One saved position (similarity/affine), kept for a new SVG with the same artboard.
   Gives: satellite switch behind the map; My location dot; directions / open house in Google Maps; readings: check that the reader stood at the right house.
   Needs his own Google Maps API key (billing account), key restricted to fnd.laamu.mv, entered in Settings, never in the ZIP. Satellite needs internet; his own map still works offline. Default view stays his SVG on white (his rule).
4. 02:26: LAYER BUTTON on the map: a) My map (his SVG, default) b) Google c) Both = his map with Google faint behind. Google strength (opacity) for Both is set by ADMINS only (right: Settings), one slider with live preview, same for everyone; start 35%.
   Details: in Both, white land fill becomes clear, his lines + names stay sharp on top; colours (category / reading) half clear; houses still tappable in all three, also in Google only (outline of the selected house). Each person's choice of layer is remembered on his device. No key, not matched yet, or offline -> button hidden / Google greyed, falls back to My map. Button compact, near the whole-island button. Google logo + credits must stay visible.
   STILL OPEN: public may use Google layers? (proposal: signed-in only)
   Samples shown 27 Dec 02:3x: look/Google layers.png, look/My list.png (code win/sample-layers.py). Waiting for OK / build.
5. 02:30 (screenshot): SIGN-IN page: form in the MIDDLE of the screen, a logo and a note text on top. Both changed in Settings ("Sign-in page": upload/remove logo png/jpg/svg-> stored re-encoded, title, note up to ~200 characters, English + Dhivehi allowed, live preview). Default: app icon, "Fonadhoo address map", short note. Text and logo are public. Must stay usable with the iPhone keyboard open and on small phones (scrolls), also change-password / first-setup cover pages same style, and computers.
   Also seen in his screenshot: sign-in showed in a plain phone font, not the app font -> load Figtree before the cover is drawn (preload).
6. 02:31: whole theme more like GLASS TILES (keep Slate). Bars, cards, side panel, buttons, pages, sign-in: see-through, blurred, light edge, soft shine. Rules: text contrast stays readable (cards ~70-80% white), solid fallback when phone has reduced transparency / no blur support / slow phone; blur only on panels, never on the map, so the map stays smooth.
   Sample: look/Glass 1.png, Glass 2.png (code win/sample-glass.py).
   Glass rules: no purple tint in page background; sign-in background = his own island drawing (never a Google picture, and only what the link picture already shows).
   02:35 RULE: never mention "council" or "meter reading / meter readers" on anything people see without signing in: sign-in page (default note), link preview, public map, side panel, app description. Default note: "Find any house in Fonadhoo by name. Forgot your password? Ask the admin." Signed-in people with the right still see the reading words.
   02:37: use icons on the sign-in page: person in Username, key/lock in Password + eye to show the password, icon on Sign in and Back to the map; icons on Title / Note in the settings page too. (Read as the sign-in page; he may also have meant the Read / Meter readings words, asked.)
   02:37 "use some icons for these" = the LAYER choices (screenshot circled "My map, Your drawing"): simple icons instead of small pictures and second lines: map icon My map, globe Google, layers icon Both. Compact glass menu.
   02:38 SIGN-IN page COMPACT: smaller logo + title + note, no second heading text, Username / Password written inside the boxes with icons (screen-reader labels kept), eye to show password, small "Back to the map" link. Sample: look/Compact sign in and layers.png (code win/sample-compact.py).
7. 02:41 BILL AMOUNT: on the New reading card show the electricity bill amount; prices adjustable in Settings (right: Settings). Prices from the bill he sent (STELCO, Hulhumale, tariff code D; do NOT copy the person's name/account anywhere):
   0-100 1.25 | 101-200 1.50 | 201-300 1.50 | 301-400 1.50 | 401-500 2.66 | 501-600 3.20 MVR per kWh, blocks are per 30 days and grow with the days (100 x days/30, rounded 2 dec) ; fuel discount 0.12 per kWh ; fixed fee WAMCO 150.00 ; late fine 2% of the unpaid old bill (NOT counted by the app). Checked: 586 kWh, 31 days = 1,207.85 with the 37.23 fine, exact match (/tmp/bill.py logic).
   Unknown, ask: price above 600 units; water prices; other tariff codes (shops, offices); Fonadhoo provider may use other prices.
   Days = between the two reading dates. Amount is an estimate, no fine / old debt. Tap = how it is counted. Seen only by people with a meter/reading right, never public. Works offline (prices saved with the map). Old readings keep the prices of their time (price list with start date). Also in history, Check and Excel.
8. 02:42 HOUSE METER HISTORY, compact, on the house card: tabs Electricity | Water (one per meter), rows newest first: month, reading, used, MVR, and WHO TOOK IT. 6 rows, then "All readings". Tap a row: photo, exact date + time, by whom, location in Google Maps, corrected by / checked by if changed. Mark rows still to check or without location. Only for people with See meters, never public. Same on the reading card (small link) and in Excel (already has Read by).
   Sample: look/Reading history.png (win/sample-history.py)
9. 02:45 PREVIOUS READING + MISSING MONTH, both need APPROVAL by a person with the Check right.
   a) First reading of a meter: a box "Previous reading" + its date appears on the New reading card (optional). Used + bill amount shown as "waiting for approval" until approved.
   b) History shows a gap as a row "Oct  Missing  + Add". Form: reading, date (inside that month), photo optional, short reason. Number must lie between the months before and after. Works offline too.
   Check mode: card "Added later" with who added it, reason, neighbours, photo if any; Approve / correct / Refuse. Marked "Waiting" in history until then and not used in totals, bill or Excel "accepted". Kept in history who added and who approved. No location is normal for these (no location flag).
   Without (b) use is counted over the whole gap with the real number of days.
   ASKED: may a person approve his own? proposal: no, unless he is the only one with the right.
   Sample: look/Missing readings.png (win/sample-missing.py)
   With a gap, the next month shows the whole use for both months (sample: Nov 722 kWh, 61 days, fixed fee counted per month); it splits after the missing month is approved.
   02:46 SEVERAL METERS IN ONE HOUSE must be clear in every new screen: house card lists all meters by name (Ground floor, First floor, Shop...) with number, last reading, kWh, MVR and a total; tap one -> its history (switcher on top with all meters, scrolls sideways). New reading: "Meter 2 of 4", after Save it goes to the next meter not read yet; the reader can pick another. Bill, previous reading, missing month, approval are per meter. Fixed waste fee: per meter as a switch on the meter (a house may pay it once) - default first electricity meter only? ASKED. Excel list with a meter number marks only that meter; with a house name marks all.
   Sample: look/Several meters.png (win/sample-meters.py)
   02:48 HISTORY + ADD MISSING MONTH more COMPACT (he circled the middle screen): meter tabs small and next to the title, low rows, reader as initial + name on one line, the add form is one line in the table (reading, date, photo icon, send icon) + one small reason line; hint under it. Rows stay tappable (min ~34 px on phones).
10. TEXT SIZE for EACH PERSON: own setting (Small, Normal, Large, Extra large) from the side panel (tap own name -> My settings), saved on the account so it follows to every device, also offline; nobody changes it for others. Whole app scales incl. cards, tables, pages (not the map drawing; house names on the map a little). Default Small/compact on phones. Typed text stays 16px+ so iPhone does not zoom. Not signed in: kept on that phone.
   Sample: look/Compact history and text size.png (win/sample-size.py)
11. 02:50 PUBLIC SEARCH NEEDS SIGN-IN: when a public viewer taps the search bar -> sign-in page; after sign-in he is back on the map with the search open. Toggle in Settings -> Public map: "Search only after sign-in", ON by default, only shown/usable when the public map is on. Back to the map link works. Sign-in icon in the bar stays. Shared house links still open the house. Off = public can search as now.
   House names stay visible on the public map (labels, tap a house). ASKED: hide the names from the public too? If yes the server must not send them.
12. 02:51 "I still can't select a whole block" (1.3.0, on his phone/computer). Checked: blockOf is right for all 1748 areas (52 are truly single). Cause most likely: hidden (Edit -> Select areas -> tap -> Whole block). FIX: a) in Edit mode the house card gets a clear "Whole block" button; b) press and hold on the map (Edit mode) selects the whole block at once, right click / hold on computer; c) in Select areas a switch "One area | Whole block" so each tap takes a block; d) result card says "9 areas selected" with Join, Category. If he says a step itself fails -> look again (his live map may be a map he uploaded himself).
13. 02:56 FARUMA as the Dhivehi font everywhere (names in cards, search, edit boxes, map labels, sign-in title/note, page titles). File: win/fonts/faruma.woff2 (from npm @javaabu/onu 0.4.0, Thaana only, 12 kB, all letters 0780-07B1). Keep the notice in licenses/faruma.txt: "Created by Ibrahim Yasir, Calligraphy by Musthafa Mohamed, Assisted by Ahmed Asif. The President's Office 2002. All rights reserved" (no written free licence found; widely used; TOLD him). Keep Noto Sans Thaana as fallback. No false bold (one weight). Tune size + line height (Faruma marks are tall) in app and on the map. Replace in sw FILES, bump cache.
    Sample: look/Faruma font.png
14. 02:58 SHARED ADDRESS LINK shows the ADDRESS NAME: title = "Autumn Villa, Fonadhoo" (+ Dhivehi name), picture = his map zoomed on that house, coloured, pin on it, English + Dhivehi name (Faruma) on the picture. Whole-map link stays as it is (map + icon, no text).
    How: link must be a real path, e.g. fnd.laamu.mv/h/p0897 (now it is #p0897, which chat apps never see); old # links keep working. Server draws the picture (resvg), 1200x630 jpg/png < 300 kB, cached, new name -> new picture address (?v=) so chats refresh. Safe text escaping. Share text also has the name.
    Only names: no owner, category detail, plot, meters. If the public map is OFF (or names hidden, see 11) -> general picture and title, no name leaks. Sample: look/Shared address.png (og/address.py)
   02:59: "good" = Shared address approved.
15. 03:01 NEW RIGHT "Assign reading lists" (under Meter readings in People; needs See meters; admin with all rights gets it on update, others off). Page "Reading lists" in the side panel for people with it: month, each reader with progress (12 of 80), Upload Excel, see / change / remove a list, copy last month.
    Excel: one sheet for all: column House (English / Dhivehi / plot / meter number) + column Reader (username). Or choose a person first and upload a sheet with only houses. Example file to download. Check before saving: found, not found, same name twice, unknown reader, reader without Enter readings right, house given to two people. Upload again = replace that month's lists of the readers in the file (asks first); readings already taken stay.
    Reader sees it at once in his Map / List ("Given by admin01"). Without this right nobody can assign to others. ASKED: may a reader still upload / change his own list when one was given to him? proposal: no, only when he has none.
    Sample: look/Assign lists.png (win/sample-assign.py)
16. 03:04 HOUSE PHOTOS on the house card: 2 places per house (1 Front, 2 Street / side). Until real ones exist, 2 GENERAL pictures (my own drawings, one set for houses; other categories use the category icon style) marked "General picture". Tap = large, swipe.
    Two new rights under Addresses: "Edit house photos" (add, replace, remove, approve - goes live at once) and "Add house photos" (upload only, waits for APPROVAL by someone with Edit house photos). While waiting: old photo stays, the uploader sees "Waiting". Approver list "Photos to approve" with old / new side by side, Approve / Refuse, badge in side panel. Both need See house details? no - need sign-in + right.
    Technical: camera or gallery, shrink to ~1600 px jpg, remove hidden GPS and other data, re-encode on server, size limit, history who added / approved, included in backup, not in Excel. Offline: queue like readings (later if hard).
    PUBLIC NEVER sees photos of homes. ASKED: public photos for public places (mosque, school..)? proposal: off.
    Sample: look/House photos.png (win/sample-photos.py)
   03:07 PHOTOS AT THE BOTTOM of the house card, ONE AT A TIME: under buttons, owner boxes and meters. Swipe left / right (arrows on computer), dots + "1 of 2", label Front / Street, small camera button for people with the right, tap = full screen. Compact card so the photo shows without much scrolling.
17. 03:10 UNDERGROUND LAYERS: Electricity cable (red, solid), Fiber network cable (orange, dashes), Water pipe (blue, solid), Sewerage pipe (brown, long dashes). Each has its own switch in the layer menu (section "Underground"), several at once, over My map / Google / Both. Tap a line (fat touch area, 22 px) -> whole line glows, card: type, name / number, length (counted), depth, size, material, year, condition, note, photo; public card shows less (see below).
    ADD / EDIT: new right "Edit underground lines": draw by tapping points along the road, move / add / remove points, end, fill details; or bring all at once from his SVG (layers named Electricity, Fiber, Water, Sewerage). Also points (manhole, valve, junction box) later.
    LENGTH needs the real scale: after matching with Google (item 3), or type one known distance. Until then no length shown.
    PUBLIC: he wants public to see them, with toggle. Settings -> Public map -> Underground: one switch per layer, plus "Show depth and details". Start OFF, he turns on (TOLD: exact cable places can help damage / theft). Server must not send layers that are off. Note on the card: "Ask before digging. The place may not be exact."
    Works offline, history who changed, included in link rules (no names council / meter reading).
    Sample: look/Underground.png (win/sample-under.py), all lines invented.
    03:13: he will upload the SVG with the REAL LINES later. Build so it works without them: Map file -> "Upload underground lines" (own upload, does not touch houses; the full map SVG with these layers is accepted too, and the 4 layers must NOT become house areas or map lines). Read <g id> names Electricity / Fiber / Water / Sewerage (any case, also with _ or numbers, sub layers). Each path / line / polyline = one line; layer or object name = line name. Same artboard 10343.82 x 9466.92. Preview: count + length per layer, unknown layers listed. Upload again: same line keeps its depth etc (match by name, then by place). No sample lines in the real app.
    03:14: DETAILS OF LINES ARE TYPED IN THE APP (depth, size, material, year, condition, note, photo), the SVG gives only the drawing. ONE upload of the same size SVG updates BOTH houses (LUP) and lines, picks up what changed by itself, details stay attached.
    Matching lines: 1 same name + layer, 2 same place (>= 70% of the shorter line within ~6 units of the other, same layer), 3 split (one old -> several new: copy details to each, ask) / merged (keep the longest, show others), 4 else new without details. Moved or longer line = same line, length counted again. Preview: same / changed / new / missing, with old line faint + new line bright; unsure ones he decides. Missing lines are not deleted: go to "Removed lines", can be put back with details. File without a line layer = that layer stays as it is (not deleted). Lines drawn in the app stay unless he says replace. Old versions can be used again, incl. lines.
    Houses: as now (matched by shape + name), names, owner, meters, readings, photos, joined places, lists stay.
    03:16: he WANTS sample lines in the app until his real ones come (changes my earlier "no sample lines"). When a layer with samples is on: message on the map all the time, "Sample lines, not real" (yellow pill under the chips, cannot be closed while they show), "Sample" tag in the layer menu, on the line card a yellow note "This is a sample. There is no real pipe here." and samples drawn paler with the word SAMPLE along the line. Mixed (one layer real, one sample): message names the layers. Uploading / drawing the first real line of a layer removes that layer's samples by itself. Button to remove all samples in Map file. Public NEVER gets sample lines (safety: digging). No Edit / length on samples.
    Sample: look/Sample lines.png (win/sample-under2.py)

# DONE in 1.5.0 (sent 27 Dec): after 1.4.0
1. (27 Dec 09:21) Explore mode: tapping a house opens a small POP-UP beside the house, not the bottom card. Map does not zoom in on tap (moves only when the pop-up would not fit; search result may still move there). Pop-up: name, Dhivehi, category; quick buttons by right: Details (opens the bottom card), Share, Call, Reading, Edit, "Suggest a correction".
   Corrections: English name, Dhivehi name, what is wrong. Waits; person with "Edit addresses" approves or refuses on page "Corrections" with badge (old -> new). Settings page "Address corrections": switch on/off, second switch "Also without signing in" (default OFF, rate limited). He wrote "or make an address right": may also mean a separate right in People - asked. Public still never sees owner, meters, photos.
   Sample: look/popup-sample.png, sample-popup.py. Waiting for his answer, then "build".
2. (27 Dec 09:25) LOCATION WITHOUT GOOGLE. (a) Pop-up for everyone, once: "Show where you are?" Allow / Not now; only then the phone's own question. Button on the map to turn on later. Blue dot + accuracy circle. Position stays on the phone (never sent or logged; readings keep working as now). Refused = plain help text. Only https.
   (b) Right "Change the map": page "Map location" (Map file): stand at a corner, tap the same corner on the map, averages GPS for about 20 checks, refuse bad accuracy; 2 points minimum, 3-4 advised, far apart; uses geo.js fit() and existing setting `place`; shows how well points agree; undo/old position back. Same `place` as the Google match, so lengths, "far from the house" and Google layer (if a key is added later) use it. Points are kept and can be corrected.
   Limits told: phone GPS 5-10 m; satellite picture still needs Google. Public gets `place` only when needed for the dot.
   Sample: look/location-sample.png, sample-location.py. Waiting for "build".

Built with choice A (all signed-in people + switch), because he said build without choosing; B (own right) still possible.

# DONE in 1.6.0 (sent 27 Dec): after 1.5.0
BUG (27 Dec 09:48, his iPhone right after 1.5.0): phone mixed old and new program files (sw.js gives the old file when the net takes over 4 s), so old layers.js opened a house instead of setting the pin. Fix in next update: one version = one set of files (versioned file addresses or cache per app version; never mix), and "New version ready, refresh" when the server version changed. Also clearer first text: "Tap where two lines meet at the road", with a small picture.
1. (27 Dec 09:51, "too difficult") MAP POINTS AS A MODE, right "Change the map", in the side panel beside Explore/Edit/Read/Check, name "Set location". Pin FIXED in the middle of the free screen; he moves and zooms the MAP under it; no tapping. Green ring + "On a corner" when a corner is within reach (gentle magnet, exact place is used otherwise). One big button "I am here" -> ring fills 20 s -> saved -> "Go to the other end of the island". Earlier points as numbered dots. After 2 points the map follows by itself to about where he stands (blue dot). After 3: "Use this location". Points list page stays for checking/removing. Top bar shows Point n of 3 + GPS accuracy; no search/chips.
   Sample: look/point-mode-sample.png, sample-pointmode.py. Waiting for "build". Build together with the BUG above (mixed files).
2. (27 Dec 09:54) VIEWERS ALWAYS SEE THEIR OWN LOCATION: signed-in and public. Once allowed, the blue dot starts by itself at every opening and stays on; the map button only centres (no longer turns it off; off switch in My settings). Not allowed yet = the question "Show where you are?" comes again at each opening (not only once), "Not now" still opens the map. Refused in the phone = short help how to turn it on. Never forced, never sent to the server, nobody else sees it. Needs the map location set first. Waiting for "build".
   CHANGED 09:56 (replaces the "Not now" part of 2): EVERYONE WHO USES THE MAP MUST ALLOW LOCATION. No "Not now". Refused = page with steps to allow, "Try again", and Sign in. Switch in Settings > Public map: "Location is needed to use the map" (default ON, he can turn it off). Not asked before the map location is set; device/browser without any location, or no fix found (timeout, not refused) = map opens anyway. SIGNED-IN people can switch it off for a while: tap round button > "Turn off for now" (1 hour / until I open the map again), then on by itself; public cannot. Signed-in who refuse can still work (only the dot is missing), so staff are never locked out.
   BATTERY: precise GPS only when moving or just after opening; when standing still about 1 minute use the low-power setting and slower checks; full stop when screen is off or app is in the background; no server traffic.
   ADDED 09:58: the round location button on the map is the one place for this. Tap = map goes to his own location (keeps zoom unless far out). Location off or not allowed = the "Show where you are?" question opens on that tap (then the phone's own question; if refused in the phone, the steps). Icon shows the state: filled = on, line through = off. Already on and centred: tap again = "Turn off for now" (signed-in only). No picture came with his message; assumed "this icon" = the round button (target icon; his old-file phone showed a pin).
   CONFIRMED 09:58 by screenshot (IMG_4576): yes, the round button between layers and full-island. KEEP THE PIN ICON he sees there (not the target icon) for this button. States: filled = on, line through = off. Before the map location is set: admin tap opens "Set location" mode; button hidden for others.

# After 1.6.0. Take notes, wait for "build".
1. (27 Dec 10:24) Pin button must show where he is, after mapping is finished. Already so in 1.6.0 once a map location is saved (opens Set location only while none is set). He should never land in Set location from this button again after that. CHECK.
2. BUG seen in his screenshot IMG_4580: "On a corner" shows on the road / along a straight edge, where no corner is. place.js corner() takes every outline point. Use only real corners (clear change of direction, or where 2+ plots meet), lying on a drawn line. Effect now: point moved by up to 15 px (about 2 m when zoomed in, up to 7 m when zoomed out).
3. (27 Dec 11:28) DIRECTION AND TURNING. (a) Blue dot gets a beam showing where the phone points (iPhone webkitCompassHeading, needs its own "Motion & Orientation" question after a tap; Android deviceorientationabsolute; true north from `place`). Hidden when the phone has no compass or accuracy is bad. (b) Map can be turned with two fingers (small dead zone so zooming does not turn it; names stay readable); compass button appears only while turned, red needle = north, tap = straight as in the drawing. Computer: Shift+drag or right-drag. (c) Button "turn with the phone" on/off: facing direction is up, dot sits lower on the screen; smooth; two-finger turn or dragging away pauses it; off by itself when the app closes. (d) All for the public too. Settings > "Buttons on the map": switch for each for people not signed in: My location, Direction, Turn the map, Turn with the phone, Layers, Whole island (default all ON). Signed-in people always have all. If My location is off for the public the "Location is needed" gate is off too. Battery: compass only while the dot shows and screen is on.
   Set location mode: keep the map straight or allow turning? (allow turning, pin fixed.)
   Sample: look/rotate-sample.png, sample-rotate.py. Waiting for "build".
   CHANGE (11:30): NO rotation button on phones; two fingers turn the map. Turn-with-phone is on the pin button: 1st tap = go to my dot, 2nd tap = map turns with the phone (icon becomes an arrow), 3rd tap = stops and straight. Compass button only while turned, tap = straight. Computer (no two fingers): keep a rotation button, click turns the map a step, plus Shift+drag. Replaces (c) button above. Waiting for "build".
4. (27 Dec 11:32) SHOW DIRECTION (ways along the roads). Button "Show direction" first in the house pop-up, for the public too (with a switch in "Buttons on the map"). Way from the blue dot along the roads, card "8 min walk, 590 m, about 2 min by motorbike", Start = map turns with you, "Turn left in 30 m", line gets shorter, new way if you leave it (>25 m for some seconds), Stop. No location: ask to allow; far from the island or no GPS: choose a start house.
   TESTED on the real map (road.py, road-test.py): roads = white space between blocks and green; land = closing of all shapes (kernel 91 at 0.5 px/unit); centre-of-road cost; whole-island tree 0.06 s in C. 1686 of 1748 plots touch a road; 13 more within 10 units; ~49 are pieces inside football grounds etc (treat a place as one unit) ; 4 unreachable (coast). Real scale 0.451 m per map unit (live place). Must be done in the phone (works offline), JS worker or once per map; test speed on slow phone.
   LIMITS told: doors unknown (stops at the nearest road side), one-way/closed roads unknown -> later idea: mark a closed road / door. White empty areas look like road.
   Sample: look/way-sample.png, sample-way.py. Waiting for "build".

# 1.7.0 BUILT AND SENT 27 Dec 2026 (items 1-4 above done)
Files: public/turn.js (compass, follow, compass and rotation buttons), road.js (roads grid, Dial search from the house, turns), way.js (Show direction, guide), corner.js (real corners). Setting 'buttons', state.off for the public. Pausing location for signed-in people moved to My settings > Location (the pin's second tap now turns the map; without a compass the old pause still opens). Tests n_turn.py, n_way2.py. On Linux updates must be tested with ZIPs from app/, not the delivered ones (Windows picture library only).
Not tested: a real iPhone compass.
# After 1.7.0. Take notes, wait for "build".
Open ideas: mark closed roads, mark a house's door.
1. (27 Dec 12:12) "let public to request location update". My reading: people can ask to move a HOUSE to the right plot. Pop-up > Suggest a correction > "The name is wrong" / "The place is wrong". Place: fixed pin, plot under it lights up, or "I am at the house now" (GPS puts the pin there; only the chosen point is sent). Goes to Corrections with old and new plot; "See both on the map"; Approve moves name, Dhivehi name, category, details, meters, photos to that plot; when a house is already there the two change places. Needs right "Edit addresses". For the public it follows the existing switch Address corrections > Also without signing in (OFF at the start). Public must not learn anything about owners. Not for joined places.
   Other possible meaning: the blue dot / whole map is off. Ask in the reply. Optional: a request can also mark the DOOR, so Show direction ends there.
   Sample look/move-sample.png, sample-move.py. Waiting for "build".
2. (27 Dec 12:15) MARK THE DOOR: wanted. "dont show it to public where the door is. use that data for directions." Third choice in Suggest a correction; pin or "I am at the door now"; checked in Corrections. Door never goes into /api/map or any public answer. When someone asks for directions the server gives only a STOP point for that one house: for houses the middle of the door's side of the plot (not the exact door), for big public places (school, mosque, health, office, sports) the road in front of the entrance. Limit the number of requests per phone. Mark visible only with right "Edit addresses" (and Move / Remove). Guide text "The door can be on another side" goes away when a stop is known. Offline / no answer: as now. If a house moves to another plot its door is cleared.
   NOT chosen by him (yet): house is missing, road is closed, photo, follow request, shops, saved places, QR.
   Sample look/door-sample.png, sample-door.py. Waiting for "build".
3. (27 Dec 12:16) "8 and 7 later" = all the others in this update: 2 house is missing, 3 road is closed, 4 photo with a request, 5 follow my request, 6 shops and services. LATER: 7 saved places, 8 QR code for each house.
   Missing house: tap a plot with no name, send names. Closed road: pin on the road, why, until when; checked first; red sign for everyone; opens by itself on the date, "I do not know" stays until someone opens it; Show direction goes around, and says so. Someone with the right can close or open a road at once. Photo: 1-2, shrunk, only for people who can approve, deleted some time after the decision. Follow: random 6-digit number, "My requests" on that phone; a looked-up number shows only waiting/approved/refused, never the content; limit look-ups. Shops: hours and phone typed by people who edit; switch "Show to the public" per shop, OFF at start; ONLY businesses/services, never houses; separate from owner details and the private phone field.
   Sample look/requests-sample.png, sample-more.py. Waiting for "build".

# LINUX VERSION (27 Dec 12:17-12:19). Waiting for "build Linux".
Proxmox container, host name LaamuMap, Debian 13, unprivileged + nesting, 2 cores, 2 GB, 20 GB advised. He knows little about Proxmox: one command to paste in the Console.
- Delivered ZIPs hold only the Windows picture library: the ZIP must carry both (or one per system) so one update works on both.
- Move data: backup made in the Windows app, restored in the container (addresses, readings, photos, accounts, map location, settings, tunnel). Windows stays until the new one works. Never run both with the same tunnel at the same time.
- FUTURE: maps of other islands. Plan the Linux version so one container can hold several maps, each apart: own folder, database, port, web address, accounts, updates. "Fonadhoo" is written into the program (titles, "You are not in Fonadhoo", canvas label, sign-in): make it a name in Settings.
- (12:25) Islands: NOT one address each. One address like maps.laamu.mv with a way to change the island. Later. "for now make the container and host this in it" = GO for the Linux version.

# 1.7.1 BUILT AND SENT 27 Dec 2026: Linux version and move
move.js (one-time code in config.move as hash, 24 h; /m/CODE, /app, /data, /hold, /release, /done), linux/ (install.sh, laamumap helper, launch.mjs), start.mjs commands bring-in and go-live, Settings > Server > Move to another server. ZIP now holds the Windows and Linux picture library. Container: /opt/laamumap, /var/lib/laamumap, service laamumap, Debian postgresql + nodejs, cloudflared from Cloudflare's own package list.
Tested: Linux to Linux, Windows (Wine) to Linux, late change kept, broken data during switch goes back, updates, broken update goes back, power cut, reset-admin, Node 20.19.2, PG 18 to 16. NOT tested: real Debian 13 / Proxmox / systemd, real cloudflared install, through real Cloudflare. Test scripts /tmp/lx (ns.sh, t.py, u.py, w.py).
His container: 109, LaamuMaps, network 192.168.70.x, has internet.
# After 1.7.1: the 7 new things (samples approved in chat? he has NOT said build for them yet). Later: saved places, QR, islands under one address.
27 Dec 13:34: he says the map is in the container now (109, 192.168.70.105:7080, worked on real Debian 13). Whether "laamumap switch" was done is not confirmed.
8. (27 Dec 14:19) "adding a meter and a house name should be in a different mode and different rights". Mode "Edit" splits into "Names" (right edit = "Edit names": names, Dhivehi, category, plot number, shown in search, joining areas, corrections; no longer needs details or meters) and "Meters" (NEW right addmeters = "Add and change meters": type, number, name, fee, remove; needs "See meters"). Owner and other details show in Names only for people who also have "See house details". Meters mode colours the map: has a meter / no meter yet (only in that mode). Server must check each part of PUT address separately, and never drop meters or details the sender cannot see. On update everyone with edit gets addmeters too, and keeps details and meters, so nobody loses anything. New person: off.
   Sample look/modes-sample.png, sample-modes.py. Waiting for "build".
9. (27 Dec 14:21) "meter reading list asigner adds list for all, a meter reader can add his personal list". Now a reader can only upload an own list by Excel and NOT when one was given. Change: a reader may have two lists in a month, "Given to me" (only the assigner changes it) and "My own" (only he changes it). Own list: tap houses / whole block on the map, search, Excel, copy last month. Never takes meters from anyone, never touches the given list; both may hold the same house. Read mode: switch between the two on the map (and "All houses" as now). Assigner sees "Also N on their own list" and can also choose houses on the map. "On nobody's list" counts only given lists. reading_lists needs a kind (given/own) in its key. Right: own list = "Enter readings", given = "Assign reading lists".
   Sample look/lists-sample.png, sample-lists.py. Waiting for "build".
   While building: names of chosen houses must stay readable on the map (they vanish under the blue in the sample).
10. (27 Dec 14:24) In Read mode: "Add a meter" on the house card, one or several at once, shown only with the right "Add and change meters" (item 8). Must also work offline (queue) or say it needs internet.
11. (27 Dec 14:24) PHOTO READS THE NUMBER: after the photo the app tries to read it, fills the box, person confirms ("Yes, save reading") or edits. Unsure = box stays empty. Never saved by itself. Compared with last month: lower or much higher = warning and checking, as now. Keep what the photo said beside what was saved, so Check shows a difference. Also try the meter number (right meter? and for adding meters).
   Tried here: RapidOCR (PP-OCR v3, models ~14 MB) on a DRAWN meter: 046127 right (0.79) in 0.4 s; the same picture blurred gave 040022 (0.54) = wrong, so confirmation is a must. The decimal place (red digit) is not known from the text: remember decimals per meter. NOT tried on real meters. LCD displays (seven segments) are harder.
   Where: on the phone (works offline, onnxruntime-web, ~25 MB once) or in the container (needs internet, simpler, CPU, 2 GB memory enough?). Photos must not go to outside companies. Prefer server first, with phone later if needed? Decide after testing with his real photos.
   ASKED HIM for 10 to 20 real photos (electricity and water, some in bad light).
   Sample look/photo-reading-sample.png, sample-ocr.py. Waiting for "build".
12. (27 Dec 14:25) Reader's list shows the readings: tab Done = number, used, amount per house. Tap a house = card with TOTAL amount for the month (all electricity meters of the house; water has no price, shown without amount) and each meter with an Edit button. Edit: number (and photo) of his OWN reading in the same month, until someone has checked it; then "Checked" with a lock and only checkers can change. Old number kept in History and shown ("It was ..."). Lower or much higher goes to checking as now. Readings of other people: view, no Edit (reading again goes to checking as now). Offline: a waiting reading can be edited on the phone before it is sent; a sent one needs internet. Amounts are estimates; missing price above 600 = "No amount".
   Sample look/fix-reading-sample.png, sample-fix.py. Waiting for "build".
13. (27 Dec 14:27) "the map follows the person when he moves" (taken as a wish, asked him to say if he meant it as a complaint). Pin button: 1st tap = go to my dot AND keep following, map straight; 2nd = also turns with the phone; 3rd = stop. Use startLead with to: null and the dot in the middle. Follow pauses when he drags the map or has a house card / pop-up / page open, and goes on after closing the card; after a drag only with a tap on the pin. Read mode: follow starts by itself when the location is on. Works for the public too. Small moves under GPS accuracy must not shake the map. GPS does not rest while following (battery): rest again after 1 min standing still. My settings > Location stays for turning off. No new screen, so no sample picture.

# 1.8.0 BUILT AND SENT 27 Dec 2026: items 1-10, 12, 13 done
ask.js (requests, pin, my requests, closed roads, shop box), fixes.js, 007.sql, own lists, addmeters right, fix readings, follow. Public limit 30 requests an hour for one internet address. Tests: t17b.py, n_new.py, n_staff.py, shim.py. Request photos are deleted 30 days after the decision.
NOT done: 11 photo reads the number (waiting for his 10 to 20 real meter photos). LATER: saved places, QR codes, several islands under one address. Water price unknown.
NOT known: whether he typed "laamumap switch" (last said: tunnel not set up in the container, checking on the IP).
# After 1.8.0. Take notes, wait for "build".
- (27 Dec 15:27) He sent a photo of a printed PRE-READING LIST (41 rows, "North Area 1", columns #, Sub, Address, Type D/B/G/BS, Meter No, Pre Reading Date, Pre Reading, Reading, Date) and asked if I can read it. Idea offered: import such a list (Excel from the utility, or a photo) = adds meters and previous readings to houses and gives the list to the reader; export the same list filled in. FOUND: water previous readings have 4 decimals (like 612.3456), but the app takes at most 3 (parse in readings.js, numeric(14,3), the phone checks): must become 4. "(1.PH)" / "(3.PH)" rows look like electricity, rows without look like water: ask. Year of the dates unclear. Do not copy names, phone numbers or meter numbers of people anywhere else.
1. (27 Dec 15:50) IMPORT THE PRE-READING LIST. His rules: Sub = meter subscription number (water and electricity of one house may share it; every meter has Sub + Meter number). Address = house name + 7-digit contact number. (1.PH)/(3.PH) = electricity with phases; no PH = water. Name repeated with 2, 3... = that address has that many meters (House A 2 = second electricity meter of House A; House B 2; House C (spelled differently) 2 = House C spelled wrong, same contact number). Type D domestic, B business (G, BS seen: ask later, G looks government). Pre reading date/reading = last reading.
   Upload finds the meter number and gives it to the house. HOUSES PANEL: each house name once, shows when it has no place on the map, filter All / Assigned / Not assigned. Assign with the pin; "next house" to go fast.
   Needs: houses without a plot; meters with sub, phase, customer type; contact number private (right "See house details"); matching order: meter number, Sub, name, spelling close + same contact; again-upload updates, never doubles; wrong name = person decides; date column day-month-year cut off after "20" (year = 2026 ASSUMED, show it to confirm); 4 decimals; last readings count as approved when the importer may check readings, otherwise wait. Rights: import + addmeters. The same list goes to the reader named on top (Reader A) as given list if that account exists. Excel first; PHOTO also possible: RapidOCR on his photo found 41 of 41 meter numbers, 40 of 41 readings (missed "5"), 40 of 41 subs, 8 s; needs a JS/onnx version for the server, everything checked by a person.
   Compared with the names in his drawing: none of the 26 houses is there (House D looks like a house on the map), live map may have more.
   Sample look/import-sample.png, sample-import.py. Waiting for "build".
   ANSWERS (27 Dec 16:03): dates "20-11-20" = 20 November 2026 (cut off). B and BS = Business, G = Government, D = Domestic. Keep the original code beside it for the export. Still waiting for the word "build".
2. (27 Dec 16:04) NOT YOUR LIST. The name on top is the person it is assigned to, but others sometimes take it. When someone uploads a list with another name: "This is not your list. It belongs to Reader A. Add it anyway?" Add anyway / Cancel. Then it becomes one of HIS lists ("Taken over from Reader A"), Reader A keeps his; a reading counts on both. Assigners also get "Give it to Reader A". Assigner page shows who took it over; History keeps it. Several lists per person and month, each with its name (North Area 1). Name on paper matched to an account; when unknown ask once "Which account is Reader A?" and remember. Two people reading the same meter: second one warned as now.
   A reader without the right "Add and change meters" can add only meters the app already knows; the rest is listed for someone with the right.
   Sample look/not-your-list-sample.png. Waiting for "build".

# After 1.9.0 (delivered 27 Dec 2026). Take notes, wait for "build".
Done in 1.9.0: import of the pre-reading list (Excel, photo), Houses panel, assign with the pin, not your list, named lists, 4 decimals, export with Sub.
- Waiting: real Excel version of his list (maybe 28 Dec) -> try it with app/prelist.js fromSheet. 10-20 meter photos (reading the number from a meter photo). Water price, price above 600 units.
- Ask: is the monthly fee per Sub? Now it counts once per house, also when a house has two electricity Subs.
- Later: saved places, QR codes, several islands under one address.
