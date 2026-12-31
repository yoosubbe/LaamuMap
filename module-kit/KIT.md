# LaamuMaps module kit 1.7.2

Read this before every change of a module. Then read `CHANGES.md` from the version in your `module.json` up to now, and bring the module up to date.

## 1. The rules

1. **Stay in your folder.** A module changes only `modules/<id>`. The main app owns the map, houses, people, rights, locations and settings. Something missing in the kit is asked from the main app chat.
2. **Never go around the kit.** The browser part imports only `../../kit.js` and its own files. The server part uses only what `start(app)` gives it, `node:` and its own packages.
3. **Talk, do not reach.** A module never reads the tables or files of another module. It asks (`app.ask`) or listens (`hear`, `hears`). The other module can be missing or switched off, so `undefined` is a normal answer.
4. **A right counts on an island, and the server checks it.** Groups give rights on their own islands (section 14). Every address has a right and asks it with the island of the house, meter, line or spot. Hiding a button is not enough.
5. **People who are not signed in**, and free accounts (for a module they are the same, 1.10.1), get nothing from a module, unless it gives them something on purpose with `open` and `visitors`. Never send them owners, details, contact numbers, meters, readings, bills or photos of homes. Never write "council" or "meter reading" where they can see it.
6. **Nothing is deleted by an update.** Changes of the database are new numbered files. An old one is never changed.
7. **Everything on the screen is English**, in short plain words. House names have English and Dhivehi; use `dir: 'auto'`. Theme Slate, glass look, no purple, no block numbers.
8. **Text goes in with `h()`**, never as HTML. The browser never asks another website for something.
9. **Work without internet** where people work outside. A mode with `offline: true` must open and keep its work on the phone.
10. **Nothing secret or personal** in code, tests, pictures or notes. Tests use invented data.
11. It must run on Node 20 (Debian 13) and Node 24 (Windows). No build step, no framework.

The way of working with the owner is in the `CLAUDE.md` at the top of the repository: write down a wish, show a picture, and build only after he writes "build".

## 2. The folder of a module

```
modules/<id>/
  module.json        who it is, its version, its rights
  package.json       "type": "module", and packages if it needs them (then also package-lock.json)
  server.js          export default function start(app) { ... return hooks }
  sql/001.sql        its tables, 002.sql and so on for later changes
  public/main.js     export default function start(app) { ... return hooks }
  public/*.css       loaded by itself, only for people who may use the module
  tests/             not part of the update file
  CLAUDE.md          tells its chat what to read
```

### module.json
| Name | Meaning |
|---|---|
| `id` | The same as the folder. Small letters. Never changes |
| `name`, `icon`, `about` | What people see in the menu and in Settings, Modules. `icon` is a name from section 6 |
| `tone` | The colour of its buttons in the menu (1.6.0): `yellow`, `blue`, `green`, `slate`, `teal`, `orange` or `red`. Without it the app chooses |
| `version` | Three numbers. Raise it for every update |
| `kit` | The version of this kit that the module follows |
| `needs` | The oldest LaamuMaps version it works with |
| `rights` | `{ key, name, text, needs, see, menu, under, brings, icon, hidden }`. Keys start with `<id>.` **Every button of the menu has a right of its own** (1.9.0), see section 15 |
| `see` | The right that opens the module |
| `also` | Rights that also bring the module to the screen: of the main app, such as `settings`, or one of your own that does not need `see` |
| `offline` | Rights whose people need the module without internet |
| `keeps` | What the module now looks after instead of the main app. Only `["contact"]`: contact numbers. See section 8 |
| `open` | Files of `public/` that people who are not signed in may get. The first one starts |

Meter reading and Cables are older than the kit, so they keep their old names of rights, tables and addresses (`addresses` in their `module.json`). A new module does not do that.

## 3. The server part

`start(app)` runs once when the app starts. It must not wait for anything and must not start its own server.

### What `app` gives
| | |
|---|---|
| `on(method, path, right, fn, raw)` | A new address `/api/x/<id>/<path>`. `path` is the text of a regular expression. `right`: a key, a list of keys (one is enough): only for people who have it on **all** islands. `at(key, find)`: by island, section 14. `''` for everyone signed in, `'open'` for everyone while the public map is on, `null` for everyone always. `raw`: the largest number of bytes, when the body is a file and not JSON |
| `fn({ req, res, url, user, m, body, send })` | What it returns is sent as JSON. `m` is the match of the path. For a file: write to `res` yourself and return `res` |
| `need(ok, text, status)` | Stops with this text for the person when `ok` is false. Status 400 when left out |
| `str(value, max)` | Clean text, and stops when it is too long |
| `q(sql, values)` | One question to the database |
| `tx(async t => ...)` | Several changes together: `t(sql, values)`. All of them happen or none |
| `log(t, user, action, target, before, after)` | A line in History. Every change gets one |
| `setting(key)`, `saveSetting(t, key, value)` | Settings. Start your keys with `<id>.` |
| `can(user, right, island)` | True or false. `user` may be null. `island` is a number, a list (all of them) or `'any'`. Without it: only when the right counts on all islands. Section 14 |
| `where`, `whereSql`, `inIsles`, `at` | The islands of a right, for lists and SQL. Section 14 |
| `changed()` | Something on the map has changed, for visitors or for anyone. Needed when it did not come from a request of someone who is signed in (1.7.1) |
| `houses` | `create(t, name, island)` (without `island` it is Fonadhoo), `contact(t, id, phone)`, `alias(t, id, name)`, `remove(t, user, id)`, `assign(t, user, id, to, how)`, `PLACED`, `norm`, `far`. New in 1.1.0: `contacts(t)`, `contactOf(t, id)`, and the same-name calls of section 9 |
| `businesses` | The shops, cafés and restaurants in the houses. See section 10 |
| `location` | `{ id, name }` of the first island. Never write the name in the code |
| `islands(t)`, `islandAt(t, x, y)` | All islands `[{ id, name }]`, and `{ id, open }` for a spot on the map. `open` is false while the public may not see it. Section 13 |
| `isleFinder(t)` | For many spots (1.7.0): `const find = await isleFinder(t)`, then `find(x, y)` gives `{ id, open }` at once, without the database |
| `files` | A folder only for the files of this module. It moves along to another server |
| `readSheet(buffer)`, `workbook(name, head, rows, widths)` | Read and write Excel |
| `bareJpeg(buffer)` | A photo without the hidden data of the phone |
| `geo` | `toLl`, `fromLl`, `metresPerUnit`, `distance` and more: between the drawing and the world |
| `calm(req, max)` | Not more than `max` requests in a minute from one place. For open addresses |
| `hear(event, async (t, data) => ...)` | Listen. It runs inside the same change of the database, also while the module is switched off |
| `tell(t, event, data)` | Tell others: they hear `<id>.<event>` |
| `answer(question, async ({ user, data }) => ...)` | Answer other modules. Check the right of `user` yourself |
| `ask(id, question, user, data)` | Ask another module. `undefined` when it is not there |

### What the main app tells
| Event | Data | What to do |
|---|---|---|
| `house.moved` | `{ from, to, why, user, merge }` | Your things of `from` go to `to`. `why` is `'assigned'`, `'joined'`, `'split'` or `'merged'`. Only with `'merged'` there is a `merge`: write down with this number what you moved, and what you changed on it |
| `house.unmerged` | `{ merge, from, to, user }` | Undo. What you wrote down for `merge` and `from` goes back from `to` to `from`, as it was. What was added to `to` afterwards stays there |
| `house.swapped` | `{ a, b, user }` | Your things of the two houses change places |
| `house.removing` | `{ id, user }` | Say no with `need`, or let your things go |
| `map.moved` | `{ island, drawing, houses, on(x, y), move(x, y), turn, size, user }` | The drawing of an island got another place. Spots where `on(x, y)` is true become `move(x, y)`. `user` is `null` when no person did it (1.6.1). Section 13 |
| `business.moved` | `{ id, from, to, user }` | Business `id` now belongs to house `to`. Its things go along |
| `business.removed` | `{ id, house, user }` | The business is about to go. Its things go back to `house` |

When a whole house moves, its businesses move along and keep their `id`. Then you hear only `house.moved`.

### Hooks that `start` can return
| Hook | |
|---|---|
| `house({ user, id, island })` | An object that is added to the answer about one house. Check the right on `island` (1.7.0) |
| `map({ user })` | An object that is added to the map. `user` is null for people who are not signed in |
| `loose(user)` | True when this person may see houses without a place on the map. Or the list of islands where they may (1.7.0), as `where` gives it |
| `holds(a)` | A piece of SQL that is true while house `a` is in use by the module, such as `EXISTS(SELECT 1 FROM ...)` |
| `counts()` | `[['Name', number]]` for the page about the server |
| `options({ user })`, `saveOptions({ t, user, body })` | Extra settings in Settings |
| `drawing(what, data)` | When a new map drawing is looked at, kept, saved or put back. Cables uses it |
| `visitors()` | True when people who are not signed in have something to see. Goes with `open` |
| `svg({ user, q, island })` | New in 1.2.0, `island` in 1.5.0: your layers in the map file that can be downloaded. See section 12 |
| `clash(name)` | The text for a broken rule of the database, by its name |

Houses are in the table `addresses`, with the id `p0001`. Point to it with `REFERENCES addresses(id)`. Your tables start with `<id>_`.

## 4. The browser part

`start(app)` in `public/main.js` runs after sign-in. `import { h, api, page, app } from '../../kit.js';` An error in a module never stops the map.

### Hooks that `start` can return
| Hook | |
|---|---|
| `modes` | A way to use the map, in the menu. See below |
| `pages` | `{ id, icon, name, about, after, can(), open(), badge() }`: a page in the menu. See "Names in the menu" below |
| `settings` | `{ icon, name, text, can(), open(back), at }`: a line in Settings. Lines about the same thing stand beside each other. They come in the group of the module. With `at` (1.8.0) the line goes into a group of the app: `'people'`, `'look'` (names, text, sign-in page), `'public'` (what everyone sees), `'map'` or `'houses'` |
| `quick(u, a)` | Buttons on the full card of a house: `{ name, icon, main, mode }` or `{ name, icon, go() }` |
| `rows(u, a, b)` | Lines on the full card of a house, such as its meters. See section 8 |
| `house(u, a)` | Something on the full card of a house. `a` holds what the server hook `house` added |
| `map(m)` | The map was loaded. `m` holds what the server hook `map` added |
| `lines()` | Lines to draw: `{ id, p: [[x, y], ...], color, dash }` |
| `layers()`, `layersName` | Switches in the layer menu: `{ name, icon, color, on, note, set(on) }` or `{ name, icon, go() }` |
| `tap([x, y])` | A tap on the map, before the house gets it. Return true when it was for you |
| `boot(mode)` | The app has opened. May be `async` |
| `work()` | Work that waits for this person (1.6.0): `{ mode, text, bar }`, such as `{ mode: 'read', text: '14 of 43', bar: .33 }`, or `null`. Shown on the map and in the menu, a tap goes to the mode. Only for people who are signed in |
| `leave()` | Before sign-out. Return false to stay, for example when work was not sent |
| `answers` | `{ question(data) }` for other modules |
| `hears` | `{ 'cables.saved'(data) }`: something happened somewhere else. The main app says `'app.houses'` after two houses became one, or after Undo: load your list again |
| `mapItems(back)`, `mapInfo(net, m)`, `publicItems(options)`, `details()` | Extra lines on the pages Map file, Public map and Address details |

**Names in the menu (1.3.0):** every mode and every page brings a clear `name` that says what it is for, and `about`: one short line under it, 45 characters or less, without a full stop. Every page also gets an `id`: small letters, numbers and dashes, different from the ids of your modes. Pages stand below the modes; `after: 'read'` puts a page right under the mode or page with that id. Someone with the right for settings can write another name and another line in Settings, Menu names. They are kept by the id of the module and this id, so **never change an id later**, and do not repeat the name of a mode in other texts of the module, because it can be different. The `chip` of a mode is shown on the map until someone writes another name.

**A mode:** its `id` starts with the id of the module. `{ id, name, about, chip, icon, can(), offline, follow, fill(u, s), fade(u, s), chips(), summary(), card(u), enter() }`. Only `id`, `name`, `icon` and `can` are needed.
- `fill` gives the colour of a house, `fade` is true for a house that steps back. Colours of a module show only in its own mode.
- `chips` is the row at the top, `summary` the card with no house chosen (call `app.sheet(..., 'sum')`), `card` the card of a house.
- `panel()` is new in 1.1.0: a list beside the map on a computer, and cards to swipe on a phone. On a computer it has a cross that leaves the mode (1.11.0). See section 11.
- `short` (1.6.0) is one word for the small buttons, such as "Reading".
- `chip` is a shorter or clearer name for the button that leaves the mode. `follow` lets the map follow the person.

### What `app` gives
| | |
|---|---|
| `can(right, where)`, `me()`, `offline()`, `location` | Who is here, and is there internet. `where`: a house `u` or a number of an island. `'all'`: on every island. Left out: on one island or more, for a menu entry. Section 14 |
| `islands()`, `island()`, `islandName(id)` | All islands, the id of the one on the screen, and a name. Section 13 |
| `mode(id)`, `now()` | Go to a mode, and which one is on |
| `open(u, far, full)`, `openHouse(u)`, `showAt(u)` | Open a house, also from a page, or only show where it is |
| `panel()`, `front(id)` | Draw the panel again; bring a house to the front of the cards, or without `id` ask which one is in front |
| `alike()`, `merge(pair)`, `undoMerge(merge)` | Houses with almost the same name. See section 9 |
| `sheet(parts, kind)`, `shut(force)`, `base()`, `head(u, extra)`, `more()` | The card on the map. `kind` is `'sum'` or `'mini'`. `more()`: the summary is open |
| `reload()`, `chips()`, `badges()`, `lines()`, `room()` | Load the map again, or draw a part again |
| `choose({ title, ids, can(id), count(ids), note, no, none, save(ids), back })` | Choose several houses on the map |
| `pickOne(text, test(u), done(u), cancel)` | Choose one house |
| `busy({ id, tap(p), cancel })`, `busy(null)`, `busyNow()` | The module takes over all taps, such as while drawing |
| `lineAt(x, y)`, `unit()` | The line under a finger, and how many metres one step of the drawing is |
| `ask(id, question, data)`, `tell(event, data)`, `has(id)` | Talk to other modules. `event` starts with your id |

### From the kit
- **Screen:** `h('button.btn', { onclick }, ...)`, `put`, `icon(name, size)`, `page(title, { back, sub }, ...)`, `closePage`, `card`, `item`, `row`, `tag`, `sw`, `seg`, `btn`, `form`, `input`, `select`, `colorField`, `toast`, `ask(title, text, yes, no, red)`, `sees`, `share`
- **Work:** `api(method, url, body)`, `safe(fn)` shows an error as a message, `mayLeave()` before leaving a form, `clean()` after saving, `shrink(photo)`, `store`, `uuid`, `when`, `monthName`, `num`
- **Without internet:** `run('queue', 'readwrite', s => s.put({ id, ... }))` keeps work until it is sent, `keep.get`, `keep.set`. Put `module: '<id>'` in everything that you queue
- **Map:** `M`, `find(id)`, `title(u)`, `partsOf`, `show`, `flyTo`, `boxOf`, `toMap`, `toScreen`, `kick`, `redraw`, `lengthOf`, `metres`, `pinStart`

A house `u` can also have `b`: its businesses, `[{ id, en, dv, t, i, x, y, w }]`. `t` is the type, `i` its icon, `w` is true when the business is the whole place.

A house `u` can also have `st` (1.2.0): `'live'` lived in, `'build'` under construction, `'empty'` an empty plot, `'zone'` a green zone (1.12.0). Only the main app shows and changes it.

A house `u` has `id`, `en`, `dv`, `n` (plot number), `c` (category), `cx`, `cy`, and `loose` when it has no place on the map.

## 5. How it looks

- Use the parts of the kit and the look comes by itself. Own CSS only for things the kit does not have. Class names start with the id.
- Colours: `var(--tx)` text, `var(--mt)` quiet text, `var(--acc)` Slate, `var(--card2)` tiles, `var(--line)`, `var(--fill)`, `var(--red)`.
- Everything that is tapped is at least 44 high. One main button on a card. Try all four text sizes, 390 wide and 1280 wide.
- Tags: `tag(text)` grey, `'ok'` green, `'wn'` yellow.

## 6. Icons
`ahead`, `around`, `arrow`, `ball`, `bars`, `boat`, `bolt`, `cable`, `cal`, `cam`, `check`, `chev`, `clock`, `colors`, `cup`, `door`, `drop`, `empty`, `eye`, `eyeoff`, `fiber`, `file`, `fit`, `food`, `gauge`, `give`, `globe`, `gov`, `health`, `higher`, `home`, `image`, `join`, `key`, `layers`, `leaf`, `left`, `list`, `lock`, `map`, `menu`, `minus`, `money`, `mosque`, `nav`, `next`, `note`, `off`, `out`, `pen`, `people`, `phone`, `pin`, `pinoff`, `plus`, `puzzle`, `road`, `ruler`, `scan`, `school`, `search`, `send`, `set`, `sewer`, `share`, `shop`, `spin`, `star`, `target`, `text`, `trash`, `turnl`, `turnr`, `undo`, `up`, `user`, `warn`, `way`, `wayl`, `x`

An icon that is missing is asked from the main app chat.

## 7. Updates

- The version goes up in `module.json`. `bash tools/make_release.sh <id> <version>` checks the module and makes the file.
- The app saves the database first, tries the new version, and goes back to the old one by itself when it does not start.
- The owner switches a module off in Settings, Modules. Its data and its rights stay.

## 8. Lines on the card of a house, and contact numbers (1.1.0)

The browser hook `rows(u, a, b)` returns `null` or:
```
{ title: 'Meters',
  rows: [{ icon: 'bolt', tone: 'bolt', name: 'Electricity', text: '95670001', phone: '7770001', end, go() }],
  add: { name: 'Add a meter', go() } }
```
- Only `name` of a row is needed. `phone` becomes a call button. `tone` is the colour of the icon: `'bolt'`, `'drop'` or nothing. `end` is something at the end of the line, such as `tag('To read')`.
- `a` is the answer about the house, with what your server hook `house` added. The main app draws the lines. They are never asked for people who are not signed in.
- `b` is a business `{ id, en, dv }`: then return only the lines of that business. Without `b` return only the lines of the house itself.
- The lines stand on the full card in House details, and those of a business in its form. A row can have `phone` and `end` together.
- **Since 1.2.0 never in View.** "View" (it was "Explore") is the same for everyone, signed in or not: name, direction, share, businesses, corrections. `quick`, `rows` and `house` are not asked there. Someone who has no right to edit but does have a module with `rows` or `house` can open House details to look.
- `app.openHouse(u)` goes from View to the full card by itself. In a mode of your own it opens the house in that mode. `app.open(u, false, true)` opens the full card, also in House details. `app.open(find('b12'), false)` in House details opens the form of that business.
- After you change something, call `app.reload()` or open the house again.

Contact numbers belong to a meter, not to an address. A module that keeps them says `"keeps": ["contact"]` in its `module.json`. While that version runs:
- the address form has no box for the contact number, and nothing is deleted,
- the main app shows the old number only for a house with no `rows` in the hook of that module, and only with the right `details`.

`houses.contacts(t)` gives `[{ id, phone }]` for all houses, `houses.contactOf(t, id)` one number or `null`. Use them once, to copy the numbers to your own table.

## 9. Two houses that are one (1.1.0)

The main app finds the pairs, joins them and can undo it. A module only shows a list. It never joins by itself.

In the browser, only with the right `edit` (otherwise `alike` gives an empty list):
- `await app.alike()` gives `[{ a, b, why }]`, the surest pair first. `a` and `b` are `{ id, en, dv, n, placed }`. `why` is `'space'`, `'letters'` or `'same'`: the same without spaces, some other letters, or exactly the same name.
- `await app.merge(pair)` opens the card where the person chooses the right name, or says "Not the same". It gives `{ id, merge }`, `{ different: true }` or `null` when it was closed. `id` is the house that is left.
- `await app.undoMerge(merge)` puts it back. The main app also offers Undo by itself after joining, and later on the page of the house.

On the server the same work without a screen:
| | |
|---|---|
| `houses.alike(t)` | The same list |
| `houses.merge(t, user, { a, b, en, dv })` | Gives `{ id, merge }`. `en` and `dv` are the names that stay |
| `houses.different(t, user, a, b)` | This pair is never shown again |
| `houses.unmerge(t, user, merge)` | Undo |

What happens: a house without a place goes into the one that has a place. When both have a place, both areas stay on the map and become one address with a new `id`; then you hear `house.moved` two times, with the same `merge`. The other name still finds the house. The old `id` is never given to another house.

## 10. Businesses (1.1.0)

A house can have several businesses. Each has a number `id` that never changes and is never used again. Your table may point to it with `REFERENCES businesses(id)`; let your things go when you hear `business.removed`.

| | |
|---|---|
| `businesses.list(t, house)` | `[{ id, house, en, dv, type, public, whole }]`. Without `house` all of them. `type`: `'shop'`, `'cafe'`, `'restaurant'` and 30 more since 1.11.0 (the keys of `public/kinds.js` of the main app), `'other'`, and `'place'`, something that is not a business, such as a jetty. Treat a type you do not know as `'other'` |
| `businesses.get(t, id)` | One of them, or `null` |

`t` may also be `app.q`. A thing of a business counts once: for the business, not for its house too. A business can be the whole place, and then the house often has no name of its own. Use the business name then.

Since 1.6.2 a business can also stand by itself, outside of every house. `list` leaves those out, and `get` gives them with `house: null`. When a business leaves its house, you hear `business.removed`, and its things stay with the house. In the browser such a one has `find('b12').house.alone`, and that "house" is only the spot around it: do not ask the server for it.

## 11. A list beside the map (1.1.0)

A mode can have `panel()`. It returns `null` (then `summary` is used as before) or:
```
{ title: 'December', sub: '48 of 428 meters read',
  short: '48 of 428',             // for the small bar on a phone; without it "sub" is used
  bar: .11,                       // how far, 0 to 1
  tool: { icon: 'up', name: 'Send', go() },
  colors: [{ id, name, n, color, on, go() }],  // 1.6.0: what the colours mean, with a number; a tap calls go, on: this one is chosen
  top: [ ... ],                   // your own parts above the list: seg(), a search box, a button
  ids: ['p0001', ...],            // the houses, in the order you want
  row(u) { return { icon, tone, name, text, end } },
  card(u) { return [ ... ] },     // the card to swipe on a phone; without it the row is used
  front(u) { ... },               // this house came to the front
  open(u) { ... },                // tapped; without it the house opens in the usual way
  empty: 'All meters are read' }
```
- **Computer:** a panel on the left, 300 wide. The map, the search and the chips make room. The card of the house stays on the right.
- **Phone:** a bar at the top of the screen with the title, `short`, the progress and `tool`, and low cards at the bottom that you swipe. The house in front is dark on the map, and the map goes there. Pull up for the list, with the map still in view.
- `row` and `card` are only called for houses that are in view, so `ids` may be long.
- Call `app.panel()` when something changed. The place in the list stays as it is. Give the same parts in `top` again when they did not change (make a search box only once), so the person can go on typing.
- While the panel shows, `summary` is not used and the search bar of the map makes room: on a computer give your own search in `top`, on a phone the search is at the top of the screen.

## 12. Layers in the map file (1.2.0, islands in 1.5.0)

Someone with the right "Download the map file" can download the map as one SVG with layers, for Illustrator. A module adds its own with the server hook `svg({ user, q, island })`. It returns a list of layers, or `null` when the person has no right to see them. **You check the right.**
```
[{ name: 'Meters',
   marks: [{ house: 'p0001', color: '#f2b705', text: '95670001' }],
   lines: [{ name: 'Main', p: [[x, y], ...], color: '#d92d20', dash: [9, 6] }] }]
```
- `marks` stand under the name of their house, a dot with the text. `lines` are in the numbers of the drawing. Use one or both.
- **`island`:** empty is the file of Fonadhoo by itself, a number is the file of that island, `'all'` is one file with every island. Give only lines of that island, and write `island: <number>` in the layer, otherwise its lines are left out. For `'all'` give all lines. The lines stay in the numbers of the map (section 13), the main app turns them for the file. Marks need nothing.
- **By island (1.7.0):** the file has only the islands where the person has "Download the map file". You still check your own right for each island: `can(user, '<id>.see', island)`, and for `'all'` leave out what is not theirs.
- Never in it: owners, contact numbers, readings, samples.
- When a drawing is uploaded, the layers Sea and land, House marks, Road names, Addresses, Businesses and Meters are left out, and the lines are read by their layer names. From the file of another island only the layer Map is read. A new layer with another name must be told to the main app chat, or its marks become plots.

## 13. Several islands (new in 1.4.0)
All islands lie on one map, in the same numbers. Fonadhoo's drawing gave the numbers, so nothing changed for its houses, lines and spots.
- **A house belongs to one island:** `addresses.location_id`, and `u.i` in the browser. Look for a name inside one island only: `WHERE a.location_id=$1`. When someone writes a list, ask which island, or take `app.island()`.
- **Drawings move.** The other islands are placed with points, and each new point moves the drawing. The main app moves plots, doors, businesses, road names and closed roads. What a module keeps in map numbers, it moves itself, inside the same change:
```js
app.hear('map.moved', async (t, { on, move }) => {
  for (const l of await t('SELECT id,points FROM my_lines')) if (l.points.some(([x, y]) => on(x, y))) await t('UPDATE my_lines SET points=$2 WHERE id=$1', [l.id, JSON.stringify(l.points.map(([x, y]) => move(x, y)))]);
});
```
  `on` works with the old numbers. `turn` is the angle in radians, `size` the factor. Old copies that a module keeps for an earlier map must move too.
- **One block can move too (LaamuMaps 2.6.0).** When many drives agree that a block is off, the app asks, and then moves it, up to 3 metres (2.9.0). The same `map.moved` is told, with only the houses of that block. `move` then changes only spots on the block and gives every other spot back as it was, so call it for every spot of a line. `drawing` is `null` for Fonadhoo's own drawing. `turn` 0 and `size` 1 do not prove that only a block moved: a whole island can slide without turning. Ask `move` for a spot very far away: only a block gives it back unchanged.
- **A block can move without a question (LaamuMaps 2.11.0).** On drawings where "Move blocks by itself" is on, such as the nine islands. The same `map.moved`, with `user: null`. Undo tells it again with the way back.
- **A person can move one plot by hand (LaamuMaps 2.17.0).** "Edit the map" tells `map.moved` once for every plot that was moved, with that house in `houses`. One corner can move and the others stay, so ask `move` for every spot. An older map that comes back tells it with the way back.
- **The parts of a drawing can get their right size (LaamuMaps 2.9.0).** Each part is moved, turned and stretched in its own way, and `map.moved` is told once for the whole drawing. `turn` is 0 and `size` is 1 then: only `move(x, y)` knows it. Spots between two parts are moved smoothly.
- **A new drawing can take the place of older ones (LaamuMaps 2.10.0).** The houses that are on both keep their ids. `map.moved` is told for the change, so lines and spots go along. A house that is not on the new drawing has no place on the map any more (`loose`), but everything on it stays.
- **Hidden islands.** Until its switch is on, people who are not signed in get nothing of an island. Before a module answers them about a spot, it asks `app.islandAt(t, x, y)` and looks at `open`; for a house: `a.location_id IN (SELECT id FROM locations WHERE shown)`.
- The map may be turned differently on each island, so never count on "up is north".

## 14. Rights by island (new in 1.7.0)
The owner makes groups in People and rights. A group has a name, islands ("All islands" counts for new ones too), ticks and people. A tick counts only on the islands of its own group. Someone in two groups has two sets, and they are never mixed. People in no group keep the rights they had, on all islands. On an island without a tick a person gets **exactly** what everyone gets who did not sign in.

**A module that is not changed shows too little, never too much.** `can(user, right)` without an island, and `on(..., 'key', ...)`, are only true for people with the right on all islands.

### On the server
| | |
|---|---|
| `can(user, right, island)` | On this island. A list: on all of them. `'any'`: on one or more, then you look at the island yourself afterwards |
| `where(user, right)` | `null`: all islands. Otherwise a list of numbers, empty when there is none |
| `whereSql(user, right, 'a.location_id')` | A piece of SQL for a list: `true`, `a.location_id IN (1,4)` or `false` |
| `inIsles(list, 'a.location_id')` | The same from a list of `where` |
| `at(right, find)` | For `on`. `find(c)` gives the island the request is about (a number, a list, or a promise of it). `c` is what `fn` gets. Without `find`: on one island or more, and your function does the rest |

```js
const isle = async id => (await q('SELECT location_id i FROM addresses WHERE id=$1', [id]))[0]?.i;
on('GET', 'stars', at('example.see'), ({ user }) => q(`SELECT s.* FROM example_stars s JOIN addresses a ON a.id=s.address_id WHERE ${whereSql(user, 'example.see', 'a.location_id')}`));
on('PUT', 'stars/(p\\d+)', at('example.mark', ({ m }) => isle(m[1])), async ({ user, m }) => { ... });
```
In SQL: `may(user_id, 'right', island)`, `may(user_id, 'right')` (all islands) and `may_somewhere(user_id, 'right')`. Ask these, never the columns of `users` or the tables of the groups.

### What to look at
- **Every way out:** lists, search, counts, badges, exports, Excel, pictures by their address, houses without a place, history, answers to other modules (`answer`), the hooks `house`, `map`, `loose` and `svg`.
- **Every way in:** also the ids inside a body. A person of Fonadhoo must not change, move, join or give away something of Gan by sending its number. Something that goes from one island to another needs the right on both.
- **A thing without a house or a spot** has no island: only for people with the right on all islands.
- **A thing that moves to another island** follows the rights of the new one. Take the island from the house each time, do not save a copy of it.
- **Work without internet.** When rights or islands change, the main app empties the kept copy on the phone (`keep`) at the next contact. The `queue` stays. Take work that was done while the person still had the right: `might(user_id, 'right', island, moment)` in SQL is true when they have it now, or had it until after `moment` (62 days at most). Mark it for someone to check.
- **New hook `leftover()`** in the browser: called when this person may not open the module any more but work of it still waits on the phone. Send it and give back how many. Show nothing.
- **Contact numbers** need the right `contacts` of the main app, on that island. Owner names `owner`, other boxes `details`, photos of houses `seephotos`.
- **History:** a line of `log` belongs to the island that `find` of `at` gave, when it was one. Without it only people with the history of all islands see the line.

### In the browser
`app.can('example.mark', u)` for a button on a house, `app.can('example.mark')` for a line in the menu. The browser only hides, the server decides.

## 15. A tick for every button (new in 1.9.0)
On the page of a person and of a group, the ticks look like the menu: one tick for each button, with the same name and icon, and small ticks below it for what the person may do there. Someone without the tick does not see the button, and the server refuses its addresses. On an island without the tick too.

| In a right | Meaning |
|---|---|
| `menu` | The button it opens: the `id` of your mode or page. Its name and icon in the menu are used on the page of rights, also when the owner gave it another name |
| `icon` | The icon, when the module is switched off and brings no menu |
| `under` | The right of the button it belongs to. It is a small tick below that button |
| `needs` | Does not work without these. They are ticked along, and go off together |
| `brings` | Ticked along on the page, but can be taken off again |
| `hidden` | No tick. It comes and goes with the rights that need it. For what several buttons share |

- **A new button is a new right.** Give it `menu`, ask it with `can` where the button is made, and use it in every address that only this page asks. An address that two pages share: `at(['a', 'b'], ...)`.
- **Splitting an older right:** nobody may lose or win anything by an update. In a new file of `sql/`: `SELECT split_right('{example.see}', 'example.list');` gives the new right to every person, group and single tick with the old one.
- **One person can differ from the group.** The owner gives or takes single ticks for one person on one island. You do not notice it: `can`, `where`, `whereSql` and `may` know it. That is one more reason never to read the tables of people and groups.
- **A page that shows itself only sometimes** (such as readings that wait on the phone) has no tick of its own. It says so with `comes: '<right>'` and `why: 'so none gets lost'` (a few words), and stands greyed below that button.
- **Rights of the main app were split too.** To show or change something of a house: `house` is the button "House details", and `owner`, `contacts`, `details`, `seephotos`, `edit` are as before. `names`, `requests` and `approve` came out of `edit` and `photos`; `position`, `collect` and `editmap` came out of `map`. `map` alone is now "Islands and drawings".
