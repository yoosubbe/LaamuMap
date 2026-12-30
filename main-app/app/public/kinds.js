// What a business can be: its name, line icon, colour, group, and the words that find it in the search.
// The order is the order on the sheet of pictures (kinds.webp). After a change here: tools/icons.py. The server reads this list too.
// A new type also needs a line in a new SQL file (businesses_type_check).
export const KIND = {
  cafe: ['Café', 'cup', '#ffd59b', 'Food', 'cafe coffee tea hotaa ކެފޭ ހޮޓާ'],
  cornercafe: ['Corner café', 'cup', '#ffdcae', 'Food', 'cafe coffee tea ކެފޭ'],
  restaurant: ['Restaurant', 'food', '#ffc9a3', 'Food', 'food ރެސްޓޯރަންޓް'],
  takeaway: ['Takeaway', 'food', '#f0d3ae', 'Food', 'take away food ޓޭކްއަވޭ'],
  bakery: ['Bakery', 'food', '#f3cfa0', 'Food', 'bread cake ބޭކަރީ'],
  shop: ['Shop', 'shop', '#bfe0f0', 'Shops', 'store ފިހާރަ'],
  cornershop: ['Corner shop', 'shop', '#c4e6cb', 'Shops', 'store ފިހާރަ'],
  grocery: ['Grocery store', 'shop', '#cfe8b0', 'Shops', 'groceries shop vegetables fruit ފިހާރަ'],
  general: ['General shop', 'shop', '#c9dbe6', 'Shops', 'store ފިހާރަ'],
  retail: ['Retail shop', 'shop', '#ffccd6', 'Shops', 'store ފިހާރަ'],
  supermarket: ['Supermarket', 'shop', '#bfe5c5', 'Shops', 'super market mart shop groceries ފިހާރަ'],
  market: ['Market', 'shop', '#ffc8bd', 'Shops', 'vegetables fruit މާރުކޭޓު'],
  fish: ['Fish', 'shop', '#b9ddf0', 'Shops', 'market tuna މަސް'],
  plants: ['Plants', 'star', '#c6e8b8', 'Shops', 'garden nursery flowers ގަސް'],
  hardware: ['Hardware', 'shop', '#d3dde3', 'Shops', 'tools paint building shop ފިހާރަ'],
  clothes: ['Clothes', 'shop', '#ffe39a', 'Shops', 'clothing fashion shop ހެދުން'],
  phones: ['Phones', 'phone', '#bcd9f2', 'Shops', 'mobile shop ފޯނު'],
  electronics: ['Electronics', 'shop', '#c3dcee', 'Shops', 'tv computer shop'],
  furniture: ['Furniture', 'shop', '#bfe6e2', 'Shops', 'sofa bed shop ފަރުނީޗަރު'],
  fuel: ['Fuel', 'shop', '#ffc4c0', 'Shops', 'petrol diesel gas ޕެޓްރޯލް'],
  garage: ['Vehicle repair', 'set', '#ffcdb8', 'Services', 'garage car motorcycle cycle mechanic ގަރާޖު'],
  workshop: ['Workshop', 'set', '#ffd7b0', 'Services', 'repair welding engineering ވޯކްޝޮޕް'],
  carpentry: ['Carpentry', 'set', '#ecd2ae', 'Services', 'carpenter wood furniture ވަޑާން'],
  tailor: ['Tailor', 'set', '#c2e6e0', 'Services', 'sewing clothes'],
  laundry: ['Laundry', 'shop', '#cfe6f5', 'Services', 'washing clothes ލޯންޑްރީ'],
  salon: ['Salon', 'star', '#ffcfdb', 'Services', 'barber hair beauty ސެލޯން'],
  pharmacy: ['Pharmacy', 'health', '#bdebd0', 'Services', 'medicine ފާމަސީ ބޭސްފިހާރަ'],
  guesthouse: ['Guest house', 'door', '#bfe6e4', 'Services', 'guesthouse hotel room ގެސްޓްހައުސް'],
  gym: ['Gym', 'ball', '#d5dce1', 'Services', 'fitness ޖިމް'],
  bank: ['Bank', 'gov', '#cbdae4', 'Services', 'atm money ބޭންކް'],
  power: ['Power house', 'bolt', '#ffe08f', 'Island', 'powerhouse electricity އިންޖީނުގެ'],
  utilities: ['Utilities', 'bolt', '#c6dcea', 'Island', 'utility water electricity'],
  boats: ['Boats', 'pin', '#bfe1f2', 'Island', 'boat ferry speedboat dhoni ދޯނި'],
  other: ['Other business', 'star', '#dbe4ea', 'Island', ''],
  place: ['Place', 'pin', '#f3e3ad', 'Island', ''],
};
export const GROUPS = ['Food', 'Shops', 'Services', 'Island'], TYPES = Object.keys(KIND), CELL = 112, COLS = 7;
// A phone can hold a map that is newer than its program. A type it does not know is another business.
export const kindOf = t => KIND[t] ?? KIND.other;
const N = new Map(TYPES.map((k, i) => [k, i]));
// Where the picture of a type is on the sheet.
export const cellOf = t => { const i = N.get(t) ?? N.get('other'); return [i % COLS, Math.floor(i / COLS)]; };
