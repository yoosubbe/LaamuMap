# Collect map data turns the way someone drives (2.9.0). Same pretend phone as turn.py.
import os;exec(open(os.path.join(os.path.dirname(__file__),'turn.py')).read().split('with sync_playwright')[0])
with sync_playwright() as p:
  b=p.chromium.launch();see=lambda:g.evaluate(SEE);asked=lambda:g.evaluate('()=>window.asked')
  def walk(n,e,at=(0,0)):
    for i in range(1,5): c.set_geolocation(dict(latitude=P['lat']+at[0]+n*i*1e-4,longitude=P['lng']+at[1]+e*i*1e-4,accuracy=5));g.wait_for_timeout(1500)
  # Collect map data turns too (2.9.0), also when the first place comes after Start.
  for late in(False,True):
    c,g,P=way(b,'granted')
    if late:c.clear_permissions();c.set_geolocation(None);c.grant_permissions(['geolocation'])
    g.get_by_label('Menu').first.click();g.wait_for_timeout(500);side=g.locator('#side')
    if not side.get_by_text('Collect map data').is_visible():side.get_by_text('Map',exact=True).first.click();g.wait_for_timeout(300)
    side.get_by_text('Collect map data').click();g.wait_for_timeout(700);g.get_by_text('Start driving').click();g.wait_for_timeout(800)
    walk(0,1);s=see();ok(f'collecting, late={late}: turns the way someone drives',s['on'] and near(s['a'],-90) and asked()==[],(s['on'],s['a'],asked()))
    if not late:
      walk(-1,0,(0,4e-4));ok('collecting: and turns at the corner',near(abs(see()['a']),180),see()['a'])
      if os.environ.get('SHOT'): g.screenshot(path=os.environ['SHOT'].replace('.png','-collect.png'))
      g.locator('#cmpb').click();g.wait_for_timeout(900);s=see();ok('collecting: the compass makes it straight',not s['on'] and near(s['a'],0),s['a']);g.get_by_text('Follow me').click();g.wait_for_timeout(1200);ok('collecting: Follow me turns again',see()['on'] and near(abs(see()['a']),180),see()['a'])
    c.close()
  b.close()
print('ALL OK' if not bad else f'{bad} BAD');raise SystemExit(bad>0)
