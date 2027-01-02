# Wishes for Meter reading

Written down here first. Build only after the owner writes "build".

## 1. A list of meters when Meters is opened (27 December 2026): built in 1.1.0
His words: "show a list of meters when i click meters in left pannel". Sample pictures were shown on the same day.

- Meters in the menu opens the map as now, with a card: "Meters", how many meters and houses, search, and All / Electricity / Water.
- One line for each meter: house, kind, meter number, last reading and its month. Sorted by house name.
- Search finds the house name (English and Dhivehi), the meter number and the Sub.
- Tapping a line shows the house on the map with its meters, as now. Closing it goes back to the list, at the same place and with the same search.
- Computer: the panel on the right. Phone: the card from the bottom; pull it down to see the map.
- Houses without a place on the map are in the list too, marked "Not on the map".
- People with the right `addmeters` see it (address `meters`). The list shows 100 lines, then "Show more". On a phone, pulled down, it shows two lines and the search.

## 2. A contact number on each meter (27 December 2026): built in 1.2.0
His words: "adding address and meter can be tow different form. address doesn't have a contact number, but meter can have a contact number". The sample with both forms was made in the main app chat.

- A form of its own for one meter: electricity or water, meter number, Sub, name, contact number, monthly fee. "Save" and "Save, then add another".
- A new meter offers the number of another meter in the same house with one tap.
- The number is sent only to people with the right `details`, as the house number is today. Someone with only `addmeters` does not see it, and saving never empties it.
- On the house, each meter shows its number with a button to call.
- The printed list saves the phone of each row on its own meter.
- Numbers that are on houses now: copied to every meter of that house that has none. Copied, never deleted. A house without meters keeps showing its number until its first meter takes it over.
- Needs from the main app (kit): the contact number of a house, and a place in the small house window for the meters.

## 3. Reading and adding meters apart (27 December 2026): built in 1.3.0
His words: "separate meter reading and meter adding, it can have a small pannel on computer on left side. suggest me a good way for it and how to handle it on mobile, show the pannel or the map or combined with some creative way". Suggested, with sample pictures:

- Read only reads. Meters only adds and changes. "Add a meter" leaves Read. For a meter that is missing on the way, Read keeps a small link "A meter is missing here", only with the right `addmeters`. It goes to the form of that house in Meters and then back to Read.
- Computer: a small panel on the left beside the narrow menu. Read: progress, search, To read / Done, nearest first. Meters: "Add a meter", search, With meters / No meter. The house opens on the right, and the list stays.
- Phone, both together: the map on top and cards at the bottom. Swipe to the next house and the map moves along. Tapping a house brings its card. Pull up for the list, with the map still showing above it.
- Phone, adding: tap a house, then Electricity or Water, and a short form opens with the house still in view. Sub, name and monthly fee are under "More". "Save, next house" goes to the nearest house without a meter.
- Reading keeps working without internet, and the camera, number and location stay as they are.
- Needs from the main app (kit): a place for a panel on the left on a computer, and cards to swipe on a phone.

## 4. From the main app chat (27 December 2026): built in 1.2.0, together with LaamuMaps 2.1.0
- **Meters of a business:** none, one or several, from the house or added new. A meter belongs to the house or to one business, never both, and counts once. No choice "No meter" on the screen.
- **Same name:** a filter in Houses for pairs with a spelling mistake: Merge, Not the same, Undo. The main app finds, merges and undoes. This module shows the filter.
- **Undo needs a record.** After `house.moved` nothing tells which meters came from the other house, and `assigned` also changes names and the monthly fee. So write down for each move: a number for the merge, the meter, the old house, the old name and fee. Undo gives exactly those meters back with their readings. Meters added after the merge stay.
- Built so: the meter form asks "This meter is for" only in a house with businesses. "Meters of the business" is a page with a tick for each meter of the house. The record is the table `meter_reading_moves`. A list row with the name of a business goes to that business.

## 5. The reading list, with the photo first (28 December 2026): built in 1.3.0
His words: "why no photo upload? i think we have build it right?" and "its the new reading list. it just shows the ore reading so they can compare". A photo was possible, but hidden behind "Upload a pre-reading list".

- The paper is the reading list of this month. The earlier reading on it is only there to compare. So the word "pre-reading" goes away on every screen and in every message.
- My own list, in this order: Photo of the reading list, Reading list from Excel, Choose on the map, Only house names from Excel, Copy last month. The same names in Reading lists and Houses.
- The photo line opens a page that asks for photos only, the Excel line one that asks for the file only.
- How the list is read, checked and saved stays the same.
- He found the first sample (a plain list and a file box) outdated. Sample 2, in the project files `reading-list-photo`: a large camera card with "Open the camera", "Photos" and "Excel", then three tiles without the paper. A page with a small picture of each photo, "Add a page" and "Read 3 pages". Then every meter with the last reading beside it, the unclear ones first, and "Save my list".
- He also marked the page "Upload a reading list" of the person who gives out lists: only Excel, two columns to fill in. Sample 3: Reading lists has the same camera card on top (camera, photos, Excel) and the readers with their progress under it. After the check, "Who reads this list?": tap a person or "I read it myself". An Excel with House and Reader still works, the app sees by itself which kind of file it is. The page of a reader has three tiles: scan another list, add on the map, copy last month.
- "when this had an excel button why not combine both?" Sample 4 replaces the first screens of 2 and 3: "Open the camera" and one button "Choose photos or Excel". The app sees by itself what the file is: photos, the printed list, House and Reader, or only house names. The tile "House names in Excel" is gone. The same card for a reader and for the person who gives out lists.
- "it can use a pre taken photo too, so the 3 option looks good". Decided: three buttons on the card, "Open the camera", "Photos" and "Excel", as in samples 2 and 3. The Excel button takes every kind of Excel, so the tile "House names in Excel" stays gone.
- Built so: `public/scan.js` has the camera card, the pages and "Who reads this list?", `public/walk.js` the panel and the cards of Read. On a computer with a mouse the card has "Choose photos" and "Excel", because a computer has no camera for paper. The Excel with the columns House and Reader, or only house names, replaces the list of that month as before. The printed list is added to it.
- In Meters the list goes by house, with the nearest first on a phone and by name on a computer. A search also finds the meter number and the Sub.

## 6. From the main app chat (28 December 2026): built in 1.4.0, together with LaamuMaps 2.2.0
- **Download the map as an SVG with layers:** this module gives the layer Meters, with the kind and the number of every meter in use. No names, contact numbers or readings, and only with the right `meters`.
- **View is the same for everyone:** the meters of a house show in Names, "All about this house", and in the modes of this module. The main app does this.

## 7. A simple workflow for reading and adding (28 December 2026): built in 1.5.0
His words: "show me a good workflow for meter reading and adding, a minimal userfriendly. i will need the hoses marked for the reader: do not show that to all the reading people. his part for himslef. and the manager of meter reding can have a look at all. and selected people. and the status. photos etc. when the reading people adds a photo they can confirm later when they go to office. so saving options be like. confirm, confirm later. that is where the reading list come in. he can view to all, done, pending, to confirm. also by (could not get in, the door is locked, i dont know the name for the filter)". Samples in the project files, `reading-workflow`:

- **Own houses only.** A reader sees only the houses on their own list, on the map and in the list. The server sends no others. Without a list the reader sees none, and first scans a list or gets one.
- **Everyone.** The manager sees all readers, with status, photos and who read what, and can choose one reader. It is a right of its own, "See everyone's readings", so he can give it to other people too. People who may check or give out lists have it from the start.
- **Saving.** Take the photo, then "Confirm" or "Confirm later". For "Confirm later" the photo is enough and the number can wait. It counts as done only after confirming.
- **At the office.** The filter "To confirm", then one photo after the other: look, type the number, "Confirm, next". A strange number still goes to Check as now.
- **Filters:** All, To read, To confirm, No access, Done. "Pending" is To read. The same colours on the map: white, yellow, coral, green. "Partly" goes away: a house is done when all its meters are.
- **No access** is the name for "could not get in". Reasons: Door locked, Nobody home, Meter blocked, Other. A photo is possible. The house stays open for this month, and a later photo replaces it.
- **Adding:** house, photo of the meter, Electricity or Water, number, "Save, next house". Contact number, Sub and name are under More.
- Works without internet. The phone store `queue` only gets new kinds of entries. A photo without a number is kept on the server, so it can be confirmed on another device.

He said "looks good, start. use the text reader from the photo, if you can't read it show a small message, photo is not a must. the textbox is a must". So: the app reads the number from the photo and puts it in the box, for the person to look at. If it cannot, a small line says so. "Confirm" needs the number, not the photo. "Confirm later" needs one of the two. The reader is on the server, so without internet the number is typed.

Not tried with real photos of his meters yet, only with invented ones. The photo of a new meter only fills in its number and is not kept.

## 8. A list of all meters (28 December 2026): built in 1.6.0
His words: "create a meter list, and filters: not binded to house, binded to house, (you can use a simple/ simpler words, i can't think of it now) needs to edit rebind and delete all with user rights. show me first". Samples in the project files, `meter-list`:

- **Meters**, a page with every meter: number, house, Sub, last reading. Search by number, house or Sub.
- **Filters:** All, With house, No house, Not on the map. "Not on the map" is a meter whose house came from a list and has no place yet.
- **One meter:** Edit, Move to another house (its old readings go with it), Take off this house (it goes to No house), Delete (old readings stay saved, asked once more first).
- **Move:** search the house, or tap it on the map.
- **Computer:** a table. Several meters can be chosen, then moved or deleted together.
- **Rights, one switch each:** Add meters, Edit meters, Move meters, Delete meters. Someone who has "Add and change meters" now keeps all four. Who may only see meters gets the list without buttons. Readers still see last readings only of their own houses.
- **How it was settled:** `sql/003.sql` lets `meters.address_id` be empty. A meter without a house is not on the map, in the month or on reading lists. Its place on a list is kept and comes back with its next house. A reading that a phone sends later is still saved.
- When a meter moves: "Meter 2" gets the next number of the new house, the monthly fee stays one for each house, the link to a business ends, and it joins the reading list of its new house when it is on none this month.
- The rights are `addmeters` (Add meters), `meter-reading.edit`, `meter-reading.move`, `meter-reading.delete`. The server checks them on the older addresses too. Removing a whole house from Houses now also needs Delete meters.
- In the menu it is "All meters", because "Meters" is the mode on the map.

## 9. The list of all meters as a PDF, and the Reading list name (28 December 2026): built in 1.7.0
His words: "i have the pdf list of all the meters now, there is one difference in address in the meter list. so if a house name matches the meter list name that becomes the actual address, if not that address should be added as a note or Reading list name and bind to that block, do not show meter reading address in public view. it should only show in meter reading module".

- The name matches a house: the meter goes to that house.
- It does not match: the name becomes the "Reading list name" of the house. Someone chooses the block once, and the app remembers it.
- The Reading list name shows only inside this module. The server never sends it to people who are not signed in.
- The app takes photos and Excel today, not PDF. He sends the PDF in the chat first. Nothing from it goes into code, tests or notes.
- "AC No." on the list is the subscription number, our Sub. This list has only electricity meters.
- **What the PDF is like:** 28 pages, 1,138 rows, real text, so no photo reading is needed. Columns: VO #, AC No., Consumer Address, Cat, Meter No, Previous date and read, New date and read. The address has the name, the phase and the contact number, and can go on in a second line. The year of the date is cut off, as on the paper. Cat is D, B, BS, G, and also MSQ, SL and STELCO. With STELCO the meter number, date and reading are one line lower. Some meter numbers have letters. No meter or AC number is there twice.
- **Compared with the names that come with the app:** 486 the same (also with a number behind the name), 208 almost the same or more than one house, 444 without a house of that name. His own map can differ a little.
- A house with another name keeps its name. A house from the list without a place stays "Not on the map" until someone chooses the block, so readers can read it already.
- Sample in the project files, `pdf-meter-list`.
- Asked: what the meter numbers with "DM-" are (19 of them).
- **The water list** (a second PDF, the same day): 14 pages, 557 rows, the same columns, no phase, readings with 4 decimals, meter numbers with letters. Every AC No. on it is on the electricity list too, with the same name. So a water meter goes to the house of its AC No., and nobody has to choose twice. One water meter number is there two times, so the app must ask which one is right instead of failing.
- Both PDFs can be uploaded, in any order. A house chosen for an AC No. counts for its other meter too.

## 10. Net meters (28 December 2026): built in 1.7.0
His words: "there are net meters in included in the list", then a third PDF, "net meter list (electricity)".

- The net meter list has 1 page, 28 rows, the same columns, no phase. All 28 AC numbers are on the electricity list too. The meter number is the same (one is different, asked), but the reading is another one. So a net meter has two numbers each month: power used (electricity list) and, as we understand it, power sent back (net meter list). He has not confirmed the second one yet.
- The PDF marks these meters as net meters by itself. Otherwise a switch "Net meter" in Edit. A tag and a filter in All meters.
- Reading asks for both numbers. History, checking and the Excel file show both.
- Asked: how the bill is counted. Until he says it, no bill estimate for net meters.
- The "DM-" numbers on the electricity list (19) are no net meters. All of them have reading 0. Probably disconnected, because the lists end with "DC: Disconnected". Asked.
- Sample: `pdf-meter-list`, "Net meters".

## 11. Codes on the lists: name and category (28 December 2026): built in 1.7.0
His words: "keep bs as bs and msq as maq etc… keep DM as dm and i will decide write its names select and catogery for it i think there are stelco names on it too", then "show me first where i select catogery and names it". This took the place of "msq is mosques (Government)", which he wrote ten minutes before.

- Every code stays as it is printed: D, B, BS, G, MSQ, SL, STELCO, and DM for numbers that start with DM. The app gives no meaning to BS, MSQ, SL, STELCO and DM by itself.
- He writes a name and chooses a category for a code, or only for some meters with that code.
- Only for people who may see meters.
- Sample in the project files, `pdf-meter-list`, "Codes - name and category". He said "good now build".
- Codes can get their name in All meters, "Codes on the lists". D and B are named Domestic and Business from the start.

## 12. New house names take their meters (28 December 2026): built in 1.7.0
His words: "when we add house names make it auto bind to the addresses".

- When a house on the map gets the name of meters that wait, they go there by themselves, within some seconds. The module looks at it whenever something new is in the history, because the kit has no message for a changed name.
- More than one house with the name, or only almost the same: a person looks, under "Names without a house".
- A block that someone chose keeps no name, or its own. The name from the list is never put on the map.
- Still open: whether the second number of a net meter is power sent back, and how its bill is counted. One net meter has two numbers on the two lists, and one water meter number is there twice. They wait under "To check".

## 13. Test mode (28 December 2026): built in 1.8.0
His words: "keep a test mode i settings as test mode, so we can test it in the field, when test is on no previous reading to show so we can do the reading".

- A line "Test mode" under Meter reading in Settings, for people with the Settings right. One switch, for everyone who reads.
- While it is on: every meter starts as To read, also when it is already read this month. No previous reading, no "used", no amount and no "lower than last time". The word Test shows in Read and on the page of the meter.
- Test readings, photos to confirm and No access are kept apart from the real ones. The server must keep them out of history, checking, bills, Excel and the reading colours after the test. The real readings are never changed or hidden for good.
- What waits on a phone keeps the mark from the moment it was read. A test reading that is sent after the switch is off is still a test reading, and the other way round. Only add to `queue`.
- Test readings can be looked at, with photos, and deleted together. Switching off deletes nothing.
- Sample: `test-mode/Test mode.png` in the project files.

## 14. Photo from the gallery when reading (28 December 2026): built in 1.8.0
His words, with a picture of the reading page: "there should be an upload button to upload a photo from gallery".

- Next to "Take the photo" a second button "From gallery". The same where the photo of a reading is changed, for No access, and for a new meter.
- The number is read from the photo in the same way.
- The date and time come from the photo when it holds them, otherwise it is the moment of choosing. The place of the phone is not the place of an older photo, so it is not saved as such. The photo keeps the mark "From gallery", so the one who checks sees it.
- A photo from another month: say it, and do not put it in this month without asking.
- Sample: `photo-from-gallery/Photo from gallery.png` in the project files.

## 15. "Reading" and "Upload my list" in the menu (28 December 2026): built in 1.8.0
His words, with a picture of the menu: "change the read to reading, and create another tab to upload their reading list. for the people who do the reading sheet, photo, excel, pdf should support".

- The menu says "Reading" in place of "Read". The mode keeps its id `read`.
- A new line under it, "Upload my list", for everyone with the right to read. It opens the page that is now hidden behind "Get my list", with Open the camera, Photos, Excel and PDF.
- Camera, photos and Excel already make a person's own list. A PDF does not yet: today it only adds to the list of all meters. Here it has to become the person's own list, found by meter number and Sub.
- A PDF without text (a scan of the paper) goes the same way as a photo.
- Before saving, the person sees how many meters were found, and which were not. A reader without the right to add meters makes no new meters with it.
- Sample: `upload-my-list/Upload my list.png` in the project files.
- A list with last readings of this month is for the next month. While test mode is on it is for this month, so it can be tried at once.

## 16. Clear names in the menu (28 December 2026): names built in 1.8.0
His words: "menu names should be self explanatory, or keep a small description under the tab name. but i should be able to change the description and what name it shows", then "now build".

- New names: Reading, Upload my list, Progress of everyone, Add meters, All meters, Houses, Give out lists, Monthly report, Waiting to send. Each has a short line (`about`) and a fixed `id`. Never change an id: his own words are saved under it.
- The line under the name, and the page where he changes both, are in the main app (2.3.0, module kit 1.3.0).
- Sample: `menu-names/Menu names.png` in the project files.

## 17. Read the number from the photo, in a frame (28 December 2026): built in 1.9.0
His words: "how do i train it to what to look for from a photo?", then photos of two electricity meters with the reading circled.

- The old wheel meter is read right already. The red wheel after the comma is left out.
- The digital screen (seven bars per digit) is read wrong: a 1 becomes a 7 and the dot is lost. A second reader looks at the bars themselves, straightens the slant, and finds the dot. Tried on his photo and on 7 harder copies of it: the whole number was right every time, the part after the dot was missing once.
- It is only tried on one kind of screen. It may only offer a number, the person still checks it before saving. When the two readers do not agree and it is not sure, offer nothing.
- The first version is `photo-reading/seg.mjs` in the project files. His photos and their numbers never go into the repository: the tests draw their own screens.
- Still wanted from him: more photos with the right number, of net meters, water meters, and photos with sun or glare.
- Bring `kit` in `module.json` up to 1.3.0 with this change.
- His rule, "they don't use the number after the dot in electric meter reading. but they use it in water meter": electricity keeps the whole number only, cut off and never rounded up (from the photo, typed, and from lists). Water keeps the digits after the dot, the red digits too. The dot must still be found on an electricity screen, or the last digit is taken as part of the whole number.
- Readings already saved with a part after the dot stay as they are.
- Five more photos (17:07): digital screens in glare, shade and at a slant, and an old wheel meter behind dull glass. Both readers failed on them. A small reader trained only on drawn pictures of meters (`photo-reading/reader/` in the project files, 1.2 MB) found the number by itself and read the whole number right on all seven photos (one last digit is half hidden by light, he has to say what it is). It was improved while looking at these seven, so only new photos can show how good it is. It is still slow, 6 to 25 seconds a photo: that has to come down before it goes in. His photos are only for testing, never for training.
- He confirmed the numbers of the seven photos. On one, light hides the last digit and he cannot read it either: then the app must not guess. It says that the number is not clear, and the person types it or takes the photo again.
- One digital screen has a last digit after the dot that the reader misses. It does not matter for electricity. For water it would.
- Seven water meters (18:49): searching the whole photo takes the number of the meter itself, printed above the wheels. So the person puts the number in a frame, on the photo that was just taken or chosen. They move, zoom and turn the photo, and only the frame is read. "Type it myself" skips it. Sample: `photo-frame/Number in the frame.png` in the project files.
- The small last wheel with only marks on a water meter is not part of the number.
- The last reading helps to choose between numbers that look alike.
- His words for the build: "include how much you have trained the water meter in the update, its ok to not to depend on it since we are confirming or confirming later. there will also be the previous reading and you can use that too. the hose reading will not be different drastically throughout out the year. you can use that data once it has enough of it", and "now build the update with the data that you have".
- The previous reading, and from three months on the usual use of the meter, choose between numbers that were seen in the photo. They never make a number that was not seen.
- On the page "Confirm" the photo is not read by itself any more: "Read the number from the photo" opens the frame there too.
- **Photos for training** (Settings): "yes keep the data downloadable for me to give it to you. and i might need the text reader for another app". With every reading the small picture from the frame is kept with the number that was confirmed and what the app had read, also in test mode. At most 3,000. One ZIP with `numbers.csv`, for people with the right to the settings. No names, houses or meter numbers. These pictures may be used for training, but never go into the repository.
- The reader works without the rest of the module: see `ocr/NOTICE.txt`.
- Tried on his fourteen photos, each in four frames, with a made-up previous reading: electricity 28 of 28 whole numbers right. Water 17 of 28 whole parts right, 10 not clear, 1 wrong. The reader was improved while looking at these photos, so new ones have to show how good it is. Two water photos are too blurred or shiny for it.
- Later: train again with his new photos, water meters first.

## 18. Names only count on their own island (28 December 2026): built in 1.8.1
Asked by the main app chat, for the four islands of 2.5.0.

- Names, plots and businesses on a list only mean houses on the island of that list. That is the island with most of the meters, or the first one. New houses from a list go there too. Meter numbers and Subs still count everywhere.
- Names that wait for their place are only offered houses on their own island.
- An older main app has no islands: then nothing changes.
- Not made yet: the question "Which island?" at an upload. It is needed before the first list of a second island is uploaded, or that list is taken for the first island.

## 19. The reader's own list, new colours, the test switch and dashboards (30 December 2026): built in 1.13.0
His words: "the meter reading person gets only his list shown, and from that he is allowed to get the reading, and count the unread and done etc from his list only, unread meters show in red collors, confirm later in blue, completed in green and no access in yellow, no access needs a comment. turn reading test mode on for now. and keep the toggle in meter reading module somewhere accessible easily, create a chart and graffs (a dash board) the dash board can access by readers but only show his statistics. the reading manager sees the progress of all or selected person. show me a sample of all these". Then: "update the card by his location, show the hose that is always closes to him first and list gets arranged from closest to farthest".

- **Reading shows only the own list**, for everyone, also for someone who has all rights (on his phone it showed all 1,698 meters). Other houses have no colour and cannot be read from there. Counts are of the own list only, and all of them count meters (today the bar counts meters and the colours count houses). Someone without a list is told how to get one. All houses stay under Progress of everyone. The server keeps a reading of a meter that is not on the person's list, because work can wait on a phone, but someone has to check it (flag `notlisted`), except from people with the right to check.
- **Colours:** to read red `#f59a90`, to confirm blue `#93bdf3`, no access yellow `#ffdb70`, done green `#97d5ae`, also on the tags. The update sets them once, they can still be changed. In charts: `#e25647`, `#3f82dc`, `#e6a812`, `#2f9e63`, always with the name and the number beside them. "To check" needs a colour that is not red.
- **No access:** a reason and a comment, both needed. "No access" that waits on a phone from before has no comment and must still be accepted.
- **Closest house first:** the card and the list follow the place of the phone, unread houses first on the card. It must not jump while someone swipes, types or has a meter open, and small GPS jumps do not count. Houses without a place come last. Without a location: as now, and it says so. Lists from paper keep their own order only when there is no location.
- **Test mode:** a button in the menu of the module and the switch on the dashboard, for people with the right `meter-reading.test` (the update gives it to who has the settings). Readers only see that it is on. The update switches it on once.
- **Dashboard:** a reader sees only the own numbers, and the server sends nothing else. The manager (the rights of `seesAll`) sees all readers or one of them. While test mode is on it shows the test readings and says so.
- Samples: `reader-dashboard/` in the project files, with `source/dash.js`.

## 20. My reading list, and an Excel for each person (30 December 2026): built in 1.14.0 on 31 December
His words: "each person should download their meter reading as an excel list, and add a button to view my reading list, a filter should be there for done, half done, to confirm, and no access etc"

- **A button "My reading list"** in the menu of the module, under Reading, for everyone who reads. It opens the page that is there now behind the list button of Reading, from the closest to the farthest house. A new button is a new right with a tick (kit, section 15): the update gives it to everyone with `read`.
- **Filters:** All, To read, Half done, To confirm, No access, Done. **Half done** is a house with more than one meter on the list, where one is read and another is not. It is about houses, the others count meters. There each house shows all its meters, with the state of each.
- **Download as Excel** on the same page: only the own list, never another person's. It takes what the filter shows, so "No access" gives a list of only those. Columns: house, Dhivehi name, meter, meter number, sub number, last month, this month, used, state, date, reason and comment. In test mode the test readings, and the name of the file says so. It needs internet. Readings that still wait on the phone are not in it, and the page says so.
- **From the dashboard:** "from their dash board when they click the the statistics of done to check etc". A tap on Done, To confirm, No access or To read (also in the ring), Meters, Done today or To check opens the list with that filter; Back goes back to the dashboard. A reader gets the own list. Who sees everyone gets the list of all readers, or of the one that is chosen, with the name of the reader on each line, and the Excel of exactly that. Average and Days left cannot be tapped.
- The server checks it: an Excel of others only for who may see everyone (`seesSql`, by island).
- Samples: `my-reading-list/` in the project files.

## 21. Lists between friends, and who sees everything (30 December 2026): built in 1.14.0 on 31 December
His words, with "All meters" crossed out in the menu of a reader: "people should not see all list if they don't have the rights, but if someone uploads a friends list they can see, and someone can ask another friend to get his list done, the receiving person has to accept or reject, show me"

- Then: "all list can be there, when they goes to it, they should filter his and his friends list separately, also download the excel files separately, statistics also for him and his friend".
- **All meters stays in the menu for everyone who reads, but shows only what the person may see.** Without the right to see everything: only the meters of the own list and of friends' lists (uploaded, or accepted), and the server sends no others (today `GET meters` sends every meter to everyone with `meters`). With the right (`seesAll`, or `addmeters`, `.edit`, `.move`, `.delete` for that island): all, as now.
- **Whose list:** Both, My list, and one for each friend, on All meters, My reading list and the dashboard. My reading list opens on My list, All meters on Both. Under it the filters of section 20. **The Excel and the statistics are of the chosen list only.** The statistics of a friend's list are only about the meters that are on it, never about the rest of what the friend does.
- **Houses** shows every house with its meters, so it goes away for people who only read. They got the tick from `sql/008.sql`. The new SQL takes `meter-reading.houses` from every person, group and single tick with `read` and without any of `meter-reading.edit`, `.move`, `.delete`, `prelist`, `addmeters`, `assign`, `check`, `meter-reading.all`, `meter-reading.report`, `settings`. Tell him: he can tick it again.
- **A friend's list that someone uploads** is seen by who uploaded it, as "Taken over from ..." (works already). It must also show under My reading list and in its Excel.
- **Ask a friend**, on My reading list: everything that is not read yet, or only chosen houses; then one person who reads on the same island (only names are sent, not their numbers); then a few words if they like. Both must have `read` on the island of every meter.
- **The friend accepts or rejects.** A number on My reading list in the menu, and a card on top of the page: who asks, how many meters, which houses, the words. Before accepting no readings are shown. Accept: the meters come on their list, "From ...". Reject: nothing happens, and the asker sees it.
- **The asker** sees Waiting, Accepted with how many are read, or Rejected, and can take the request back while it waits. The meters stay on both lists, a meter that one reads is done on both. A request ends with the month. No request twice for the same meters to the same person.
- It works inside the app only: no message goes to a phone that has the app closed. Needs internet.
- Whoever sees everyone sees the lists of both. History gets a line for asked, accepted, rejected and taken back.
- Samples: `lists-between-friends/` in the project files.

## 22. Read the number on the phone itself (2 January 2027): noted for the next build, not built
His words: "can you make it run on phones browser?", and after the plan below: "keep it noted for next build". So it goes in when he writes "build" for the next update. The screens stay the same, so there is no sample.

**What he was told**
- The number in the frame is read on the phone, also without internet. Today it has to be typed then. The person still confirms every number.
- Not sure: with internet the server looks too (the same as now, with PaddleOCR). Without internet the person types it.
- A phone that cannot run the reader uses the server, as now.
- Photos of paper lists stay on the server: 12 MB more to download, and a full list could take minutes on a weak phone.
- About 5 MB to download, once for each phone. He tests it on his iPhone before he relies on it.

**Tried on 2 January**, headless Chromium on a computer, `ort.wasm.min.mjs` of onnxruntime-web 1.31.1 with one thread, and the code of `ocr/meter.mjs` with a canvas in place of the JPEG reader
- 3 drawn numbers, 3 right. First photo 1.1 s, the next ones 0.6 s. With the processor slowed 4 times: 3.9 s and 2.5 s.
- Paper list parts, slowed 4 times: 4.0 s for the first strip of 640 lines (with loading the model), 0.2 s a word, and every word is read twice.
- Not tried: a real phone, Safari on an iPhone, real photos, memory on a weak phone.

**To build**
- Main app: the security header of the page (`default-src 'self'` in `server.js`) blocks WebAssembly; this was tested. It needs `script-src 'self' 'wasm-unsafe-eval'`. That is a change for the main app chat, with a line in the kit.
- Files for the phone: `meter.onnx` (1.2 MB), `ort-wasm-simd-threaded.wasm` (14.8 MB, 3.8 MB with gzip), its `.mjs`, and `ort.wasm.min.mjs` (the file here now is for Node). Files from `public/` are sent without gzip, so these must be packed, or it is 16 MB.
- `sw.js` saves everything again with each version and the install fails when one file fails. So do not put these files in its list: keep them in a cache of their own, named after their content, only for people with `read`, fetched in the background. Otherwise every update downloads them again. `sw.js` deletes every cache that is not its own, so it has to leave this one.
- Share the reading code between `ocr/meter.mjs` and the phone, in a worker, so the screen does not freeze. `worker-src` falls back to `'self'`.
- `choose` in `dial.js` must run on the phone with the same facts as on the server: the last reading, the usual use and the number of months. Check which of them `GET month` already sends. Test mode sends none, as now.
- The small picture and what the app read still go to "Photos for training".
- Test: `tests/frame.cjs` also with the internet off, with a browser that has no WebAssembly, and that an update does not download the reader again.

**Maybe later:** PP-OCRv6 (June 2026, Apache 2.0) in place of the v3 models on the server. Compare them on his lists and photos first. Not asked for.
