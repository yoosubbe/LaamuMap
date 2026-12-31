// The same as ui.py, for the tests in JavaScript: opens a line of the menu on a phone.
export async function menu(g, name, wait = 500) {
  if (!await g.locator('#side.on').count()) { await g.locator('.mnb:visible,.mnu:visible,[aria-label=Menu]:visible').first().click(); await g.waitForTimeout(450); }
  await g.locator('#side .nv').filter({ has: g.locator(`span:text-is("${name}")`) }).first().click(); await g.waitForTimeout(wait);
}
