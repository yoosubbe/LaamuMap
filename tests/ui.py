# Opens a line of the menu, on a phone (large buttons) and on a computer (slim bar with a panel beside it).
FIND = """(name)=>{const t=e=>{const s=e.querySelector(':scope>span');return(s?[...s.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(''):e.textContent).trim()};
const seen=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&!e.closest('[hidden],[inert]')};
return [...document.querySelectorAll('#side .nv,#hub .nv,#side .rl')].filter(e=>seen(e)&&t(e)===name)[0]??null}"""
def opened(g):
    if g.locator('#side.bar').count(): return
    if not g.locator('#side.on').count():
        g.locator('.mnb:visible,.mnu:visible,[aria-label=Menu]:visible').first.click(); g.wait_for_timeout(450)
def menu(g, name, wait=500):
    opened(g); e = g.evaluate_handle(FIND, name).as_element()
    if not e and g.locator('#side.bar').count():
        for r in range(g.locator('#side .rl[data-g]').count()):
            b = g.locator('#side .rl[data-g]').nth(r)
            if b.get_attribute('data-g') not in ('requests', 'mine', 'photos', 'people', 'settings', 'share', 'terms'):
                b.click(); g.wait_for_timeout(350); e = g.evaluate_handle(FIND, name).as_element()
                if e: break
    assert e, f'The menu has no line "{name}"'
    e.click(); g.wait_for_timeout(wait)
def words(g):
    opened(g); return g.locator('#side').inner_text() + ('\n' + g.locator('#hub').inner_text() if g.locator('#hub').count() else '')
