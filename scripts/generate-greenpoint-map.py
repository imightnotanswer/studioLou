"""Turn an OpenStreetMap extract into SVG path data for the Contact page map (components/GreenpointMap.tsx).

Run once; the output is committed as lib/greenpointMap.json:
  python3 -m venv venv && ./venv/bin/pip install shapely
  curl the Overpass query (streets, coastline, water, parks, subway stations around 40.715-40.742, -73.968 to -73.940) to osm.json
  ./venv/bin/python scripts/generate-greenpoint-map.py osm.json lib/greenpointMap.json
Map data © OpenStreetMap contributors (ODbL).
"""
import json, math, sys
from shapely.geometry import LineString, Polygon, Point, box, MultiPolygon
from shapely.ops import unary_union, polygonize, linemerge

src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src))

# Frame: portrait 600x800 user units, centred a little south of the studio so the park shows.
W, H = 600, 800
C_LAT, C_LON = 40.7296, -73.9530
M_PER_UNIT = 3.0  # 1800m x 2400m
KX = 111320 * math.cos(math.radians(C_LAT)) / M_PER_UNIT
KY = 110540 / M_PER_UNIT

def xy(lat, lon):
    return ((lon - C_LON) * KX + W / 2, (C_LAT - lat) * KY + H / 2)

frame = box(0, 0, W, H)
big = box(-200, -200, W + 200, H + 200)

def line(e):
    return LineString([xy(p['lat'], p['lon']) for p in e['geometry']])

# --- land / water from the coastline (land is on the left of a coastline way) ---
coast = [line(e) for e in d['elements'] if e['type'] == 'way' and e['tags'].get('natural') == 'coastline']
coast_clip = [g for c in coast for g in ([c.intersection(big)] if True else [])]
merged = unary_union([c for c in coast_clip if not c.is_empty] + [big.exterior])
pieces = list(polygonize(merged))
land_probe, water_probe = [], []
for c in coast:
    cs = list(c.coords)
    for (x1, y1), (x2, y2) in zip(cs, cs[1:]):
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy)
        if L < 1: continue
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        nx, ny = dy / L, -dx / L  # left normal in y-down screen space
        land_probe.append(Point(mx + nx * 0.6, my + ny * 0.6))
        water_probe.append(Point(mx - nx * 0.6, my - ny * 0.6))
land = []
for p in pieces:
    l = sum(1 for q in land_probe if p.contains(q)); w = sum(1 for q in water_probe if p.contains(q))
    if l > w: land.append(p)
land = unary_union(land)

# inland water polygons (Newtown Creek basins etc.)
water_polys = []
for e in d['elements']:
    if e.get('tags', {}).get('natural') != 'water': continue
    if e['tags'].get('water') in ('wastewater', 'basin', 'reservoir', 'pond', 'fountain'): continue  # plant tanks, not the creek
    if e['type'] == 'way' and e['geometry'][0] == e['geometry'][-1] and len(e['geometry']) > 3:
        water_polys.append(Polygon([xy(p['lat'], p['lon']) for p in e['geometry']]).buffer(0))
    elif e['type'] == 'relation':
        outers = [m for m in e['members'] if m.get('role') == 'outer' and 'geometry' in m]
        ls = linemerge([LineString([xy(p['lat'], p['lon']) for p in m['geometry']]) for m in outers])
        for poly in polygonize(ls):
            water_polys.append(poly.buffer(0))
if water_polys:
    land = land.difference(unary_union(water_polys))
land = land.intersection(frame).simplify(0.6)

# --- parks ---
parks = []
for e in d['elements']:
    if e.get('tags', {}).get('leisure') != 'park': continue
    if e['type'] == 'way' and e['geometry'][0] == e['geometry'][-1]:
        parks.append((e['tags'].get('name'), Polygon([xy(p['lat'], p['lon']) for p in e['geometry']]).buffer(0)))
    elif e['type'] == 'relation':
        outers = [m for m in e['members'] if m.get('role') == 'outer' and 'geometry' in m]
        ls = linemerge([LineString([xy(p['lat'], p['lon']) for p in m['geometry']]) for m in outers])
        for poly in polygonize(ls):
            parks.append((e['tags'].get('name'), poly.buffer(0)))
park_geom = unary_union([p for _, p in parks]).intersection(land).simplify(0.6)

# --- streets by weight ---
CLASS = {
    'motorway': 'major', 'motorway_link': 'major', 'trunk': 'major', 'trunk_link': 'major',
    'primary': 'major', 'primary_link': 'major', 'secondary': 'mid', 'tertiary': 'mid',
}
streets = {'major': [], 'mid': [], 'minor': []}
named = {}
named_rank = {}
for e in d['elements']:
    t = e.get('tags', {})
    if 'highway' not in t or e['type'] != 'way': continue
    g = line(e).intersection(frame.buffer(20))
    if g.is_empty: continue
    cls = CLASS.get(t['highway'], 'minor')
    streets[cls].append(g)
    if t.get('name'):
        named.setdefault(t['name'], []).append(g)
        if t['highway'] not in ('motorway', 'motorway_link', 'trunk_link', 'primary_link'):
            rank = 1 if cls in ('major', 'mid') else 2
            named_rank[t['name']] = min(named_rank.get(t['name'], 9), rank)

def path(geom, close):
    out = []
    geoms = getattr(geom, 'geoms', [geom])
    for g in geoms:
        if g.is_empty: continue
        if g.geom_type == 'Polygon':
            for ring in [g.exterior, *g.interiors]:
                cs = list(ring.coords)
                out.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in cs[:-1]) + 'Z')
        elif g.geom_type in ('LineString', 'LinearRing'):
            cs = list(g.coords)
            out.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in cs))
        elif hasattr(g, 'geoms'):
            out.append(path(g, close))
    return ''.join(out)

def lines_path(gs):
    m = unary_union(gs)
    m = linemerge(m) if m.geom_type == 'MultiLineString' else m
    return path(m.simplify(0.4), False)

studio = xy(40.732062, -73.9542784)
stations = [(e['tags']['name'], xy(e['lat'], e['lon'])) for e in d['elements'] if e['type'] == 'node']

# label anchors
park_labels = []
for name, p in parks:
    if name and p.area > 4000:
        c = p.intersection(frame)
        if not c.is_empty and c.area > 4000:
            rp = c.representative_point(); park_labels.append((name, rp.x, rp.y, c.area))

def street_angle(name, near):
    gs = named.get(name)
    if not gs: return None
    m = unary_union(gs)
    pt = Point(near)
    s = m.project(pt) if m.geom_type == 'LineString' else None
    best = min(getattr(m, 'geoms', [m]), key=lambda g: g.distance(pt))
    s = best.project(pt)
    a, b = best.interpolate(max(0, s - 15)), best.interpolate(min(best.length, s + 15))
    ang = math.degrees(math.atan2(b.y - a.y, b.x - a.x))
    if ang > 90: ang -= 180
    if ang < -90: ang += 180
    p = best.interpolate(s)
    return p.x, p.y, ang

data = {
    'W': W, 'H': H,
    'projection': {'lat0': C_LAT, 'lon0': C_LON, 'kx': round(KX, 3), 'ky': round(KY, 3)},
    'land': path(land, True),
    'parks': path(park_geom, True),
    'major': lines_path(streets['major']),
    'mid': lines_path(streets['mid']),
    'minor': lines_path(streets['minor']),
    'studio': [round(studio[0], 1), round(studio[1], 1)],
    'stations': [[n, round(x, 1), round(y, 1)] for n, (x, y) in stations if 0 < x < W and 0 < y < H],
    'parkLabels': sorted([[n, round(x, 1), round(y, 1)] for n, x, y, a in park_labels], key=lambda r: -len(r[0]))[:4],
    'streetLabels': {},
}
for name, near in [('Manhattan Avenue', (studio[0], studio[1] + 150)), ('Greenpoint Avenue', (studio[0] + 140, studio[1] + 10)),
                   ('Nassau Avenue', (studio[0] + 150, studio[1] + 260)), ('Franklin Street', (studio[0] - 120, studio[1] - 60)),
                   ('McGuinness Boulevard', (studio[0] + 120, studio[1] - 100))]:
    r = street_angle(name, near)
    if r: data['streetLabels'][name] = [round(v, 1) for v in r]
# street names for the zoomed-in map: spaced along each named street, rank 1 = bigger streets
def abbreviate(n):
    for a, b in [(' Avenue', ' Ave'), (' Street', ' St'), (' Boulevard', ' Blvd'), (' Place', ' Pl'),
                 (' Expressway', ' Expy'), (' Parkway', ' Pkwy'), (' Road', ' Rd'), (' Bridge', ' Br'), ('North ', 'N ')]:
        n = n.replace(a, b)
    return n
names = []
for name, rank in named_rank.items():
    m = unary_union(named[name]).intersection(frame.buffer(-6))
    m = linemerge(m) if m.geom_type == 'MultiLineString' else m
    for g in getattr(m, 'geoms', [m]):
        if g.geom_type != 'LineString' or g.length < 40: continue
        step = 170
        n = max(1, int(g.length // step))
        for i in range(n):
            s0 = (i + 0.5) * g.length / n
            a, b = g.interpolate(max(0, s0 - 8)), g.interpolate(min(g.length, s0 + 8))
            ang = math.degrees(math.atan2(b.y - a.y, b.x - a.x))
            if ang > 90: ang -= 180
            if ang < -90: ang += 180
            p = g.interpolate(s0)
            names.append([abbreviate(name).upper(), round(p.x, 1), round(p.y, 1), round(ang, 1), rank])
data['streetNames'] = names
json.dump(data, open(out, 'w'))
print({k: (len(v) if isinstance(v, str) else v) for k, v in data.items()})
