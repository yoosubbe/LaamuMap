# Changes of the module kit

The newest is on top. A module writes in its `module.json`, under `kit`, which version it follows.

- First number: something old was taken away. A module must be changed before it runs again.
- Second number: something new was added. Modules keep working. Look if it is useful, then raise `kit` in the module.
- Third number: only the text became clearer.

## 1.12.0
Made together with LaamuMaps 2.30.0. Modules keep working.
- **Green zone:** the mark of a house (`u.st`, `addresses.mark`) can also be `'zone'`. Section 4.
- **On a computer the buttons of a module stand in a column at the left** and stay open. `--l` and `map.pad.l` are larger then: put something at the left edge with `var(--l)`, never at a fixed place.
- **The first page:** a group or a person can start with a button of your module. Its key is kept, so never change the `id` of a mode or page. A right with `menu` in `module.json` puts it in that list by itself.
- `localStorage` has `away` = 1 for someone who saw the card for people outside the map. Tests with a phone at sea set it.

## 1.11.0
Made together with LaamuMaps 2.27.0: one bar on top of a computer, and more types of businesses. Modules keep working.
- **35 types of businesses.** `type` in `businesses.list` and `t` in `u.b` can be any key of `public/kinds.js` of the main app. More can come: treat a type you do not know as `other`. `i` in `u.b` is still a line icon.
- **On a computer the list of `panel()` always shows in its mode** and has its own cross, which leaves the mode. The extra button on the map to open it is gone there.
- The space for the map on a computer begins under the bar: `--t` from above, `--l` from the left. Use them if your module places something itself.

## 1.10.1
Made together with LaamuMaps 2.26.0: free accounts. Nothing to change in a module.
- People can register themselves, when the owner allows it. Such a **free account is a visitor for a module**: `app.me()` is empty, and `user` is empty on the server.

## 1.10.0
Made together with LaamuMaps 2.21.0: the new menu on the phone.
- **Four new icons:** `scan`, `bars`, `cal` and `give`. Give every button of your module its own icon. A module that uses one writes `"needs": "2.21.0"`.
- The menu places the buttons itself. When a group has one too many, your first mode or page becomes a wide button with its `about` line. What your hook `work` gives shows there with "Continue".

## 1.9.0
Made together with LaamuMaps 2.20.0: a tick for every button of the menu. All of it is in section 15.
- **A right says which button it opens** (`menu`) or under which it stands (`under`). `brings`, `hidden` and `icon` are new too. A module without them still works: its rights stand in a list of their own below its name.
- **`split_right('{old}', 'new')`** in SQL gives a new right to everyone who had the old one.
- **Single ticks of one person** win over the groups. `can` and `may` know it.
- **A page can say `comes` and `why`** when it shows itself only sometimes.
- The main app's rights `edit`, `photos` and `map` were split, see section 15. If your module asks for `map` or `edit`, look if it still means the right thing.
- `node module-kit/check.mjs` looks if `under`, `needs` and `brings` name rights that exist.

## 1.8.0
Made together with LaamuMaps 2.18.0: Settings in groups, similar things together.
- **`settings` can say where a line belongs:** `at: 'people'`, `'look'`, `'public'`, `'map'` or `'houses'` puts it into that group of the app. Without `at` it stands in the group of the module, as before. Use `at` only when someone would look for it there. What people see without signing in belongs to `'public'`. A module that uses `at` writes `"kit": "1.8.0"` and `"needs": "2.18.0"`.

## 1.7.3
Made together with LaamuMaps 2.17.0. Nothing new to use, two things to know:
- **"Edit the map".** A person can move, join, split and remove plots by hand. When it goes on the map, `map.moved` is told once for every plot that was moved, with that one house in `houses`. `move` changes only spots on that plot, and its parts can go differently far, so call it for every spot. When an older map comes back, it is told again with the way back.
- When two plots become one, or a removed plot gives its house to another one, you hear `house.moved` with `why: 'joined'`, as when a split block is joined again.

## 1.7.2
Made together with LaamuMaps 2.16.0. Nothing new to use, one thing to know:
- **People who are not signed in get the shapes of the map in pieces.** First every plot is there roughly (up to about 2 metres off, `M.shapes[].p` has fewer corners), and the exact corners come when they look at that part. Do not measure or snap to corners in a file that visitors get. `x0`, `y0`, `cx`, `cy` and the names are there at once.
- Printing gives an empty sheet with one line. A module that needs paper gives a file (PDF, Excel) instead, as Meter reading does.

## 1.7.1
Made together with LaamuMaps 2.14.0. Nothing new to use, one thing became important:
- **The answer of the map is kept on the server.** What your server hook `map` gives is asked again after every request of someone who is signed in. When your module changes something on the map in another way (a request of a visitor, a timer), call `app.changed()`, otherwise people see the old one.

## 1.7.0
Made together with LaamuMaps 2.13.0: groups with rights by island. A module that follows it writes `"kit": "1.7.0"` and `"needs": "2.13.0"`. **Every module should follow it.** Until then it runs as before for people with rights on all islands, and is closed for people who have only some islands. All of it is in section 14.
- **Server:** `can(user, right, island)`, `where`, `whereSql`, `inIsles`, `at(right, find)` for `on`, `isleFinder(t)` for many spots. In SQL `may(user, right, island)`, `may_somewhere`, `might`.
- **Without an island, `can(user, right)` is only true when the right counts on all islands.** The same for `on(..., 'key', ...)`.
- **Hooks:** `house` also gets `island`. `loose` may give a list of islands. `svg` is asked for people with only some islands too. New in the browser: `leftover()`.
- **Browser:** `app.can(right, u)`, with a house or the number of an island.
- **`see: true`** on a right in `module.json` puts its tick under "They can see".
- **The right `details` is split:** `owner` (owner names), `contacts` (contact numbers), `details` (the other boxes), and `seephotos` for photos of houses. A module that shows contact numbers now asks `contacts`. Meter reading does.
- **Never read `users.rights` in SQL.** It is empty for people in a group.

The idea `islandAt` for many spots is done with this. Still open: `lifted(f)` and `block: true` in `map.moved`.

## 1.6.2
Made together with LaamuMaps 2.12.0. Only the text became clearer, modules keep working.
- **Businesses outside of a house:** a shop or a place can now stand anywhere on the map. Modules see only those in houses, as before. New type `place`. Section 10.
- **All islands are open to everyone** from the start. So what a module shows without signing in is now asked for all 13 islands. Owners, contact numbers, details and meters stay for people with the right, also when an island is finished.
- **The row of categories is one button now.** Your own buttons on top of the map stay a row.

## 1.6.1
Made together with LaamuMaps 2.11.0. Only the text became clearer, modules keep working.
- **There are 13 islands now**, about 8,800 plots. Do not count on four islands, and do not draw or load everything of all islands at once.
- **`map.moved` without a person:** on some drawings the drives move a block by themselves. Then `user` is `null`. It was `null` before too, when a new drawing took the place of older ones.

## 1.6.0
Made together with LaamuMaps 2.10.0, the new layout. A module that uses something from here writes `"kit": "1.6.0"` and `"needs": "2.10.0"`. Everything of 1.5.0 still works, nothing was taken away.
- **`tone` in `module.json`:** the colour of your buttons in the menu: `yellow`, `blue`, `green`, `slate`, `teal`, `orange` or `red`. Without it the app chooses one that is free. No purple. Section 2.
- **New hook `work()`** in the browser: `{ mode, text, bar }`, or `null`. The card "work to do" on the map and in the menu, such as "14 of 43". A tap goes to that mode. Section 4.
- **`colors` in `panel()`:** the colours of your mode with a number, and a tap filters. Section 11. Take your own row of filters out of `top` when you use it.
- **`short`** in `panel()`, and `short` of a mode, are used more now: keep them really short, "14 of 43". A mode with `short: 'Reading'` has that word on its small button.
- **The panel on a phone** is a bar at the top and low cards at the bottom, so more of the map is in view. Call it as before.
- **Class names:** the main app uses `mnt` and `who9`. Give your own classes a name of your own (Meter reading and the main app both had `who`).
- **A new drawing can take the place of older ones.** The houses keep their ids, and `map.moved` is told, so lines and spots go along. Section 13.
- In the hook `lines`, `layers` and `svg` nothing changed.

Ideas for the next version: `lifted(f)` of `ui.js` in the kit (Meter reading), `block: true` in `map.moved` (Cables), `islandAt` for many spots (Cables).

## 1.5.1
Made together with LaamuMaps 2.9.0. Only the text. Nothing to change in a module that calls `move` for every spot of a line. Section 13.
- `map.moved` is now also told when the parts of a drawing get their right size and turn, each part its own. `turn` is 0 and `size` is 1 then, although `move` turns and stretches. So never work with `turn` and `size` alone: ask `move` for every spot.
- Nothing moves by itself any more. The app asks first, and a block moves in one step, up to 3 metres. Undo tells `map.moved` again.

## 1.5.0
Made together with LaamuMaps 2.8.0: the map file of one island, or of all. A module that uses it writes `"kit": "1.5.0"` and `"needs": "2.8.0"`. Everything of 1.4.0 still works. Section 12.
- **`svg({ user, q, island })`:** `island` is new. Empty: the file of Fonadhoo, as before. A number: only that island. `'all'`: every island.
- For one island the main app takes `lines` only from layers that say `island: <the same number>`. So a module that does not know this yet gives nothing wrong: its lines are just not in the file of Gan.
- `marks` need no change. They follow their house.
- An island can be changed with a file (`drawings/add`). Houses keep their ids. Nothing to do for a module.

Idea for the next version, from Meter reading: `lifted(f)` of `ui.js` in the kit. It runs when no finger is left, also when an iPhone took it away without `pointerup`.
Idea for the next version, asked by Cables: `block: true` in `map.moved` when only one block moved.

## 1.4.1
Made together with LaamuMaps 2.6.0. Only the text. `map.moved` is now also told when one block moves a little, because many drives agree on it. Nothing to change in a module that calls `move` for every spot of a line. Section 13.
Idea for the next version, asked by Cables: `islandAt` for many spots at once.

## 1.4.0
Made together with LaamuMaps 2.5.0: several islands on one map. A module that uses it writes `"kit": "1.4.0"` and `"needs": "2.5.0"`. Everything of 1.3.0 still works. Section 13.
- **Every house has an island:** `addresses.location_id` on the server, `u.i` in the browser. Fonadhoo is 1. The same house name may stand on two islands, so a name alone no longer finds a house.
- **Islands:** `app.islands()` and `app.islandAt(t, x, y)` on the server, `app.islands()`, `app.island()` and `app.islandName(id)` in the browser. `houses.create(t, name, island)`.
- **New event `map.moved`:** the drawing of an island got another place. A module that keeps spots of the map (lines, points) must move them along.
- An island can be hidden from people who are not signed in. The main app leaves out its houses, and the `lines` of your hook `map` that touch it. Everything else you send to the public you check yourself with `islandAt`.

## 1.3.0
Made together with LaamuMaps 2.3.0. A module that follows it writes `"kit": "1.3.0"` and `"needs": "2.3.0"`. Everything of 1.2.0 still works, and an older main app ignores the new words.
- **A line under every name in the menu:** `about` in `modes` and `pages`. Section 4, "Names in the menu".
- **Every page has an `id`** that never changes. The names that someone writes in Settings, Menu names, are kept by it. A page without one gets an id from its name, and loses the written name when you change yours.
- **A page can stand under another line:** `after`, the id of that line.
- The mode "Names" of the main app is called "House details" now. Its id is still `edit`.

## 1.2.0
Made together with LaamuMaps 2.2.0. A module that uses `svg` writes `"kit": "1.2.0"` and `"needs": "2.2.0"`.
- **"Explore" is now "View", the same for everyone.** `quick`, `rows` and `house` are no longer drawn there, but on the full card in Names. Its id is still `view`. Section 8.
- **Names can be opened just to look**, by someone who may not edit but has a module with `rows` or `house`.
- **`app.openHouse(u)`** goes from View to the full card, `app.open(business, false)` in Names opens the form of the business.
- **Your layers in the map file:** server hook `svg`. Section 12.
- **House marks:** `u.st` in the browser, `addresses.mark` on the server: lived in, under construction, empty plot. Section 4.
- The map has colours of its own now, changed in Settings, Map colours: sea, sand, land. Your `fill` lies on top, as before.

## 1.1.0
Made together with LaamuMaps 2.1.0. Everything of 1.0.0 still works. A module that uses something from here writes `"kit": "1.1.0"` and `"needs": "2.1.0"`.
- **Lines in the window of a house:** browser hook `rows(u, a, b)`. Section 8.
- **Contact numbers move to the module:** `"keeps": ["contact"]`, `houses.contacts`, `houses.contactOf`. Section 8.
- **Two houses that are one:** `app.alike`, `app.merge`, `app.undoMerge`, the same on the server, `merge` in `house.moved`, and the new event `house.unmerged`. Section 9. A module that has things on houses must listen to `house.unmerged`.
- **Businesses:** `businesses.list`, `businesses.get`, the events `business.moved` and `business.removed`, and `u.b` in the browser. Section 10.
- **A list beside the map:** `panel()` in a mode, `app.panel`, `app.front`. Section 11.
- New icon: `cup`.

## 1.0.0
The first version, made together with LaamuMaps 2.0.0. Meter reading 1.0.0 and Cables 1.0.0 follow it.
