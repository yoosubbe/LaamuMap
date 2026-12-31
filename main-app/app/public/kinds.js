// What a business can be: its name, line icon, colour, group, the words that find it in the search, and its first level on the map.
// The order is the order on the sheet of pictures (kinds.webp). After a change here: tools/icons.py. The server reads this list too.
// A new type also needs a line in a new SQL file (businesses_type_check).
export const KIND = {
  cafe: ['Café', 'cup', '#ffd59b', 'Food', 'cafe coffee tea hotaa ކެފޭ ހޮޓާ', 'normal'],
  cornercafe: ['Corner café', 'cup', '#ffdcae', 'Food', 'cafe coffee tea ކެފޭ', 'normal'],
  restaurant: ['Restaurant', 'food', '#ffc9a3', 'Food', 'food ރެސްޓޯރަންޓް', 'normal'],
  takeaway: ['Takeaway', 'food', '#f0d3ae', 'Food', 'take away food ޓޭކްއަވޭ', 'normal'],
  bakery: ['Bakery', 'food', '#f3cfa0', 'Food', 'bread cake ބޭކަރީ', 'normal'],
  shop: ['Shop', 'shop', '#bfe0f0', 'Shops', 'store ފިހާރަ', 'normal'],
  cornershop: ['Corner shop', 'shop', '#c4e6cb', 'Shops', 'store ފިހާރަ', 'normal'],
  grocery: ['Grocery store', 'shop', '#cfe8b0', 'Shops', 'groceries shop vegetables fruit ފިހާރަ', 'normal'],
  general: ['General shop', 'shop', '#c9dbe6', 'Shops', 'store ފިހާރަ', 'normal'],
  retail: ['Retail shop', 'shop', '#ffccd6', 'Shops', 'store ފިހާރަ', 'normal'],
  supermarket: ['Supermarket', 'shop', '#bfe5c5', 'Shops', 'super market mart shop groceries ފިހާރަ', 'important'],
  market: ['Market', 'shop', '#ffc8bd', 'Shops', 'vegetables fruit މާރުކޭޓު', 'always'],
  fish: ['Fish', 'shop', '#b9ddf0', 'Shops', 'market tuna މަސް', 'small'],
  plants: ['Plants', 'star', '#c6e8b8', 'Shops', 'garden nursery flowers ގަސް', 'small'],
  hardware: ['Hardware', 'shop', '#d3dde3', 'Shops', 'tools paint building shop ފިހާރަ', 'normal'],
  clothes: ['Clothes', 'shop', '#ffe39a', 'Shops', 'clothing fashion shop ހެދުން', 'normal'],
  phones: ['Phones', 'phone', '#bcd9f2', 'Shops', 'mobile shop ފޯނު', 'small'],
  electronics: ['Electronics', 'shop', '#c3dcee', 'Shops', 'tv computer shop', 'small'],
  furniture: ['Furniture', 'shop', '#bfe6e2', 'Shops', 'sofa bed shop ފަރުނީޗަރު', 'small'],
  fuel: ['Fuel', 'shop', '#ffc4c0', 'Shops', 'petrol diesel gas ޕެޓްރޯލް', 'important'],
  garage: ['Vehicle repair', 'set', '#ffcdb8', 'Services', 'garage car motorcycle cycle mechanic ގަރާޖު', 'normal'],
  workshop: ['Workshop', 'set', '#ffd7b0', 'Services', 'repair welding engineering ވޯކްޝޮޕް', 'small'],
  carpentry: ['Carpentry', 'set', '#ecd2ae', 'Services', 'carpenter wood furniture ވަޑާން', 'small'],
  tailor: ['Tailor', 'set', '#c2e6e0', 'Services', 'sewing clothes', 'small'],
  laundry: ['Laundry', 'shop', '#cfe6f5', 'Services', 'washing clothes ލޯންޑްރީ', 'small'],
  salon: ['Salon', 'star', '#ffcfdb', 'Services', 'barber hair beauty ސެލޯން', 'normal'],
  studio: ['Studio', 'image', '#cfe0ea', 'Services', 'photo photos printing print crafts camera art ސްޓޫޑިއޯ', 'normal'],
  pharmacy: ['Pharmacy', 'health', '#bdebd0', 'Services', 'medicine ފާމަސީ ބޭސްފިހާރަ', 'important'],
  guesthouse: ['Guest house', 'door', '#bfe6e4', 'Services', 'guesthouse hotel room ގެސްޓްހައުސް', 'important'],
  gym: ['Gym', 'ball', '#d5dce1', 'Services', 'fitness ޖިމް', 'small'],
  bank: ['Bank', 'gov', '#cbdae4', 'Services', 'atm money ބޭންކް', 'important'],
  power: ['Power house', 'bolt', '#ffe08f', 'Island', 'powerhouse electricity އިންޖީނުގެ', 'always'],
  utilities: ['Utilities', 'bolt', '#c6dcea', 'Island', 'utility water electricity', 'important'],
  boats: ['Boats', 'pin', '#bfe1f2', 'Island', 'boat ferry speedboat dhoni ދޯނި', 'always'],
  other: ['Other business', 'star', '#dbe4ea', 'Island', '', 'small'],
  place: ['Place', 'pin', '#f3e3ad', 'Island', '', 'important'],
};
export const GROUPS = ['Food', 'Shops', 'Services', 'Island'], TYPES = Object.keys(KIND), CELL = 112, COLS = 7;
// Places that are a category of a house and not a business. Their pictures stand on the same sheet, after the businesses.
export const HOUSE = {
  mosque: ['Mosque', 'mosque', '#bfebdd', 'Houses', '', 'always'],
  school: ['School', 'school', '#ffd9b0', 'Houses', '', 'always'],
  health: ['Health centre', 'health', '#ffc9cf', 'Houses', '', 'always'],
  sports: ['Football ground', 'ball', '#d3edb0', 'Houses', '', 'always'],
};
// Which picture goes with the icon of a category.
export const HOUSEKIND = { mosque: 'mosque', school: 'school', health: 'health', ball: 'sports' };
const SHEET = [...TYPES, ...Object.keys(HOUSE)]; export const ROWS = Math.ceil(SHEET.length / COLS);
/* ---------- levels: from which zoom a sign is on the map ---------- */
// k: the zoom where they start. The order is the importance too: when two signs do not fit, the one that starts first stays.
export const LEVELS = [{ id: 'always', name: 'Always', k: 0 }, { id: 'important', name: 'Important', k: .3 }, { id: 'normal', name: 'Normal', k: .7 }, { id: 'small', name: 'Small', k: 1.5 }], MOST = 8, LAST = 4;
export const firstLevel = t => kindOf(t)[5], isKind = t => SHEET.includes(t);
// What Settings made of them. Without anything (also a map that a phone saved earlier) it is the first four. kinds: only the ones that were changed.
export const levelsOf = v => { const L = v?.levels?.length ? v.levels.map(l => ({ ...l })).sort((a, b) => a.k - b.k) : LEVELS.map(l => ({ ...l })), has = new Set(L.map(l => l.id)); return { levels: L, kinds: Object.fromEntries(Object.entries(v?.kinds ?? {}).filter(([k, l]) => isKind(k) && has.has(l))) }; };
// The level of a place: its own one, or that of its kind.
export const levelFor = (V, t, own) => V.levels.find(l => l.id === own) ?? V.levels.find(l => l.id === (V.kinds[t] ?? firstLevel(t))) ?? V.levels.at(-1);
// A phone can hold a map that is newer than its program. A type it does not know is another business.
export const kindOf = t => KIND[t] ?? HOUSE[t] ?? KIND.other;
const N = new Map(SHEET.map((k, i) => [k, i]));
// Where the picture of a type is on the sheet.
export const cellOf = t => { const i = N.get(t) ?? N.get('other'); return [i % COLS, Math.floor(i / COLS)]; };
