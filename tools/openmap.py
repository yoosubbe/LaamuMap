# python3 tools/openmap.py /mnt/project-files/uninhabited-islands/open-map   ->  main-app/app/public/openmap.js   (needs shapely)
# The open map of the four islands: beach, reef, land, roads and airport, in the look of the Fonadhoo drawing.
# Roads and coast are from OpenStreetMap and Overture Maps (ODbL), water, beach and the green edge from Copernicus Sentinel-2.
# The file stays open data, apart from the houses and drives in the app.
import json, math, os, sys, re, shapely
from shapely.geometry import shape, Polygon, LineString, MultiPolygon
from shapely.ops import unary_union, linemerge
D = os.path.join(sys.argv[1], 'open-map'); LAT, LNG = 1.88, 73.53; KX, KY = 111320 * math.cos(math.radians(LAT)), 110580
load = lambda n: json.load(open(os.path.join(D, n + '.geojson')))['features']
flat = lambda g: shapely.transform(g, lambda c: (c - [LNG, LAT]) * [KX, KY])
G = lambda f: flat(shape(f['geometry'])); kind = lambda f: f['properties'].get('kind'); U = unary_union
shore = {kind(f): G(f).buffer(0) for f in load('shore')}; roads = load('roads'); inf = load('infrastructure'); use = load('land-use')
# Half the width of a road, in metres.
R = dict(secondary=6.2, tertiary=5.5, residential=3.4, unclassified=3.6, track=2.2, service=2.6)
dam = [G(f) for f in inf if kind(f) == 'dam']; road = U([G(f).buffer(R.get(kind(f), 1.5)) for f in roads] + [d.buffer(6.2) for d in dam])
# The two causeways as lines of their own, so that drives can correct them: Fonadhoo to Kahdhoo, and Kahdhoo to Maandhoo, where the middle of the two lanes is taken.
long9 = lambda g: g.length; way1 = max(dam, key=long9); way1 = max((G(f) for f in roads if G(f).buffer(3).contains(way1)), key=long9); two = sorted((G(f) for f in inf if kind(f) == 'bridge'), key=long9)[-2:]
two = [g if g.coords[0][0] < g.coords[-1][0] else LineString(list(g.coords)[::-1]) for g in two]; way2 = LineString([[(a + b) / 2 for a, b in zip(*(g.interpolate(i / 12, normalized=True).coords[0] for g in two))] for i in range(13)])
ways = [(way1 if way1.coords[0][0] < way1.coords[-1][0] else LineString(list(way1.coords)[::-1]), 12), (way2, 14)]
land = shore['land']; clean9 = {kind(f): G(f).buffer(0) for f in load('clean')}; field = U([G(f).buffer(0) for f in inf if kind(f) in ('airport', 'apron')])
# One clean colour for the land, with an even green edge along the beach. Everything but the coast and the roads was left out on his wish (28 December 2026).
ground, sand, edge = clean9['ground'], clean9['sand'], clean9['edge']; pier = U([G(f).buffer(3.5, cap_style='flat') for f in inf if kind(f) == 'pier']).difference(ground)
# Roads are lines with a width, so that drives can move them a little. Over the water the causeways take their place.
water = U([w.buffer(20) for w, _ in ways]).difference(ground.buffer(-2)); wide = {}
for f in roads: wide.setdefault(2 * R.get(kind(f), 1.5), []).append(G(f).difference(water))
# The long road between the villages of Isdhoo and Kalaidhoo (his wish, 30 December 2026). It joins two drawings, so it stays whole where the drawings have a gap (join: 1).
# It ends inside both villages, on their own streets: 200 metres after the border, and at the first streets of Kalaidhoo.
JOINS = [('Isdhoo Bodumagu', 12, (18895, 19658), 200)]; joined = []
import shapely.ops
for name, w, (ox, oy), more9 in JOINS:
  f = max((f for f in roads if f['properties'].get('name') == name), key=lambda f: G(f).length); g = G(f); g = g if g.coords[0][0] < g.coords[-1][0] else LineString(list(g.coords)[::-1])
  at = g.project(flat(shapely.geometry.Point(ox / (111320 * math.cos(math.radians(1.94))) + 73.40, oy / 110580 + 1.94))); joined.append((shapely.ops.substring(g, 0, min(g.length, at + more9)), w)); roads = [r for r in roads if r is not f]; roads.append({**f, 'geometry': shapely.geometry.mapping(shapely.transform(shapely.ops.substring(g, min(g.length, at + more9), g.length), lambda c: c / [KX, KY] + [LNG, LAT]))})
wide = {}
for f in roads: wide.setdefault(2 * R.get(kind(f), 1.5), []).append(G(f).difference(water))
def merged(L): g = linemerge([p for g in L for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'LineString' and p.length > 1]); return [p.simplify(.4) for p in (g.geoms if hasattr(g, 'geoms') else [g])]
# The picture of the water ends in a straight line. The distance from land gives it a round end.
# Numbers: millionths of a degree from the first corner, each one as the step from the one before.
def steps(P):
  o = []; a = b = 0
  for x, y in P:
    u, v = round(x / KX * 1e6), round(y / KY * 1e6)
    if o and (u, v) == (a, b): continue
    o += [u - a, v - b]; a, b = u, v
  return o
# One list for every piece of an area: its outer edge, then its holes.
def rings(g, eps, small=30):
  out = []
  for p in (g.geoms if hasattr(g, 'geoms') else [g]):
    if p.geom_type != 'Polygon' or p.area < small: continue
    p = p.simplify(eps); q = [s for s in (steps(list(c.coords)[:-1]) for c in [p.exterior, *p.interiors]) if len(s) >= 6]
    if q: out.append(q)
  return out
# The new islands show the shallow water farther out.
more = shore.get('wide', Polygon())
A = dict(deep=rings(shore['deep'].buffer(40).intersection(land.buffer(800).union(more.buffer(1600))), 4, 2000), reef=rings(shore['reef'].intersection(land.buffer(640).union(more.buffer(1440))), 2.5, 400), sand=rings(sand, .5), ground=rings(ground, .4), edge=rings(edge, .5, 60), pier=rings(pier, .3))
streets = [dict(w=round(w, 1), p=steps(g.coords)) for w, L in sorted(wide.items()) for g in merged(L) if g.length > 4] + [dict(w=w, p=steps(g.simplify(.4).coords), join=1) for g, w in joined]
lines = [dict(p=steps(G(f).coords), w=30 if kind(f) == 'runway' else 14) for f in inf if kind(f) in ('runway', 'taxiway')]
# Names of roads, one for about every 500 metres. "Hin'gun" is written Hingun in the drawing.
clean = lambda n: re.sub(r"\s+", ' ', n.replace("'", '').replace('Kadhdhoo', 'Kahdhoo').replace('kadhdhoo', 'Kahdhoo')).strip()
names = {}
for f in roads:
  n = f['properties'].get('name')
  if not n or re.search(r'council|read(ing|er)', n, re.I): continue
  g = G(f); inner = re.search(r'\((.*)\)', n); water = g.difference(land.buffer(20)).length > g.length * .5
  if 'Causeway' in n: n = 'Causeway' if water or not inner else inner[1] if n.startswith('Causeway') else n[:inner.start()]
  names.setdefault(clean(n), []).append(g)
for (n, *_), (g, w) in zip(JOINS, joined): names.setdefault(clean(n), []).append(g)
label = []
for n, L in sorted(names.items()):
  seen = []
  for g in sorted(L, key=lambda g: -g.length):
    m = g.interpolate(.5, normalized=True)
    if any(m.distance(s) < 500 for s in seen): continue
    a, b = g.interpolate(max(0, g.length / 2 - 12)), g.interpolate(min(g.length, g.length / 2 + 12)); seen.append(m); label.append([n, *steps([(m.x, m.y)]), round(math.degrees(math.atan2(-(b.y - a.y), b.x - a.x)))])
spots = [['Airport', *steps([field.centroid.coords[0]])]] + [['Harbour', *steps([G(f).centroid.coords[0]])] for f in use if kind(f) == 'marina']
# Islands where nobody lives: their name, and how large they are in hectares.
isles = [[o['name'], *steps([((o['at'][0] - LNG) * KX, (o['at'][1] - LAT) * KY)]), o['ha']] for o in sorted(json.load(open(os.path.join(sys.argv[1], 'names.json'))), key=lambda o: -o['ha'])] if os.path.exists(os.path.join(sys.argv[1], 'names.json')) else []
head = '''// The open map of Laamu Atoll. Made by tools/openmap.py, do not change it by hand.
// (c) OpenStreetMap contributors, Overture Maps Foundation: Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/
// Beach, water and the green edge: contains modified Copernicus Sentinel data 2025-2026.
// All places are steps in millionths of a degree, longitude first, from "from". An area is a list of its edge and its holes.
'''
out = dict(**{'from': [LAT, LNG]}, areas=A, lines=lines, streets=streets, ways=[dict(p=steps(w.coords), w=n) for w, n in ways], roads=label, spots=spots, isles=isles); t = head + 'export const OPEN = ' + json.dumps(out, separators=(',', ':'), ensure_ascii=False) + ';\n'
assert not re.search('council|meter read', t, re.I); to = os.path.join(os.path.dirname(__file__), '../main-app/app/public/openmap.js'); open(to, 'w').write(t); print(len(t) // 1024, 'KB', {k: (len(v), sum(len(s) for q in v for s in q) // 2) for k, v in A.items()}, len(streets), 'roads', len(label), 'names', spots)
