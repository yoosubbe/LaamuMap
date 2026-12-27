# LaamuMaps module kit 1.0.0

Read this before every change of a module. Then read `CHANGES.md` from the version in your `module.json` up to now, and bring the module up to date.

## 1. The rules

1. **Stay in your folder.** A module changes only `modules/<id>`. The main app owns the map, houses, people, rights, locations and settings. Something missing in the kit is asked from the main app chat.
2. **Never go around the kit.** The browser part imports only `../../kit.js` and its own files. The server part uses only what `start(app)` gives it, `node:` and its own packages.
3. **Talk, do not reach.** A module never reads the tables or files of another module. It asks (`app.ask`) or listens (`hear`, `hears`). The other module can be missing or switched off, so `undefined` is a normal answer.
4. **Rights are per person and the server checks them.** Every address has a right. Hiding a button is not enough.
5. **People who are not signed in** get nothing from a module, unless it gives them something on purpose with `open` and `visitors`. Never send them owners, details, contact numbers, meters, readings, bills or photos of homes. Never write "council" or "meter reading" where they can see it.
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
| `version` | Three numbers. Raise it for every update |
| `kit` | The version of this kit that the module follows |
| `needs` | The oldest LaamuMaps version it works with |
| `rights` | `{ key, name, text, needs }`. Keys start with `<id>.` |
| `see` | The right that opens the module |
| `also` | Rights of the main app that also bring the module to the screen, such as `settings` |
| `offline` | Rights whose people need the module without internet |
| `open` | Files of `public/` that people who are not signed in may get. The first one starts |

Meter reading and Cables are older than the kit, so they keep their old names of rights, tables and addresses (`addresses` in their `module.json`). A new module does not do that.

## 3. The server part

`start(app)` runs once when the app starts. It must not wait for anything and must not start its own server.

### What `app` gives
| | |
|---|---|
| `on(method, path, right, fn, raw)` | A new address `/api/x/<id>/<path>`. `path` is the text of a regular expression. `right`: a key, a list of keys (one is enough), `''` for everyone signed in, `'open'` for everyone while the public map is on, `null` for everyone always. `raw`: the largest number of bytes, when the body is a file and not JSON |
| `fn({ req, res, url, user, m, body, send })` | What it returns is sent as JSON. `m` is the match of the path. For a file: write to `res` yourself and return `res` |
| `need(ok, text, status)` | Stops with this text for the person when `ok` is false. Status 400 when left out |
| `str(value, max)` | Clean text, and stops when it is too long |
| `q(sql, values)` | One question to the database |
| `tx(async t => ...)` | Several changes together: `t(sql, values)`. All of them happen or none |
| `log(t, user, action, target, before, after)` | A line in History. Every change gets one |
| `setting(key)`, `saveSetting(t, key, value)` | Settings. Start your keys with `<id>.` |
| `can(user, right)` | True or false. `user` may be null |
| `changed()` | The public map has changed, send it again |
| `houses` | `create(t, name)`, `contact(t, id, phone)`, `alias(t, id, name)`, `remove(t, user, id)`, `assign(t, user, id, to, how)`, `PLACED`, `norm`, `far` |
| `location` | `{ id, name }` of the island. There is one now. Never write the name in the code |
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
| `house.moved` | `{ from, to, why, user }` | Your things of `from` go to `to` |
| `house.swapped` | `{ a, b, user }` | Your things of the two houses change places |
| `house.removing` | `{ id, user }` | Say no with `need`, or let your things go |

### Hooks that `start` can return
| Hook | |
|---|---|
| `house({ user, id })` | An object that is added to the answer about one house. Check the right |
| `map({ user })` | An object that is added to the map. `user` is null for people who are not signed in |
| `loose(user)` | True when this person may see houses without a place on the map |
| `holds(a)` | A piece of SQL that is true while house `a` is in use by the module, such as `EXISTS(SELECT 1 FROM ...)` |
| `counts()` | `[['Name', number]]` for the page about the server |
| `options({ user })`, `saveOptions({ t, user, body })` | Extra settings in Settings |
| `drawing(what, data)` | When a new map drawing is looked at, kept, saved or put back. Cables uses it |
| `visitors()` | True when people who are not signed in have something to see. Goes with `open` |
| `clash(name)` | The text for a broken rule of the database, by its name |

Houses are in the table `addresses`, with the id `p0001`. Point to it with `REFERENCES addresses(id)`. Your tables start with `<id>_`.

## 4. The browser part

`start(app)` in `public/main.js` runs after sign-in. `import { h, api, page, app } from '../../kit.js';` An error in a module never stops the map.

### Hooks that `start` can return
| Hook | |
|---|---|
| `modes` | A way to use the map, in the menu. See below |
| `pages` | `{ icon, name, can(), open(), badge() }`: a page in the menu |
| `settings` | `{ icon, name, text, can(), open(back) }`: a line in Settings |
| `quick(u, a)` | Buttons in the window of a house: `{ name, icon, main, mode }` or `{ name, icon, go() }` |
| `house(u, a)` | Something in the details of a house. `a` holds what the server hook `house` added |
| `map(m)` | The map was loaded. `m` holds what the server hook `map` added |
| `lines()` | Lines to draw: `{ id, p: [[x, y], ...], color, dash }` |
| `layers()`, `layersName` | Switches in the layer menu: `{ name, icon, color, on, note, set(on) }` or `{ name, icon, go() }` |
| `tap([x, y])` | A tap on the map, before the house gets it. Return true when it was for you |
| `boot(mode)` | The app has opened. May be `async` |
| `leave()` | Before sign-out. Return false to stay, for example when work was not sent |
| `answers` | `{ question(data) }` for other modules |
| `hears` | `{ 'cables.saved'(data) }`: something happened somewhere else |
| `mapItems(back)`, `mapInfo(net, m)`, `publicItems(options)`, `details()` | Extra lines on the pages Map file, Public map and Address details |

**A mode:** its `id` starts with the id of the module. `{ id, name, chip, icon, can(), offline, follow, fill(u, s), fade(u, s), chips(), summary(), card(u), enter() }`. Only `id`, `name`, `icon` and `can` are needed.
- `fill` gives the colour of a house, `fade` is true for a house that steps back. Colours of a module show only in its own mode.
- `chips` is the row at the top, `summary` the card with no house chosen (call `app.sheet(..., 'sum')`), `card` the card of a house.
- `chip` is a shorter or clearer name for the button that leaves the mode. `follow` lets the map follow the person.

### What `app` gives
| | |
|---|---|
| `can(right)`, `me()`, `offline()`, `location` | Who is here, and is there internet |
| `mode(id)`, `now()` | Go to a mode, and which one is on |
| `open(u, far, full)`, `openHouse(u)`, `showAt(u)` | Open a house, also from a page, or only show where it is |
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

A house `u` has `id`, `en`, `dv`, `n` (plot number), `c` (category), `cx`, `cy`, and `loose` when it has no place on the map.

## 5. How it looks

- Use the parts of the kit and the look comes by itself. Own CSS only for things the kit does not have. Class names start with the id.
- Colours: `var(--tx)` text, `var(--mt)` quiet text, `var(--acc)` Slate, `var(--card2)` tiles, `var(--line)`, `var(--fill)`, `var(--red)`.
- Everything that is tapped is at least 44 high. One main button on a card. Try all four text sizes, 390 wide and 1280 wide.
- Tags: `tag(text)` grey, `'ok'` green, `'wn'` yellow.

## 6. Icons
`ahead`, `around`, `arrow`, `ball`, `boat`, `bolt`, `cable`, `cam`, `check`, `chev`, `clock`, `colors`, `door`, `drop`, `empty`, `eye`, `eyeoff`, `fiber`, `file`, `fit`, `food`, `gauge`, `globe`, `gov`, `health`, `higher`, `home`, `image`, `join`, `key`, `layers`, `leaf`, `left`, `list`, `lock`, `map`, `menu`, `minus`, `money`, `mosque`, `nav`, `next`, `note`, `off`, `out`, `pen`, `people`, `phone`, `pin`, `pinoff`, `plus`, `puzzle`, `road`, `ruler`, `school`, `search`, `send`, `set`, `sewer`, `share`, `shop`, `spin`, `star`, `target`, `text`, `trash`, `turnl`, `turnr`, `undo`, `up`, `user`, `warn`, `way`, `wayl`, `x`

An icon that is missing is asked from the main app chat.

## 7. Updates

- The version goes up in `module.json`. `bash tools/make_release.sh <id> <version>` checks the module and makes the file.
- The app saves the database first, tries the new version, and goes back to the old one by itself when it does not start.
- The owner switches a module off in Settings, Modules. Its data and its rights stay.
