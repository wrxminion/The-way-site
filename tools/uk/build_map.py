#!/usr/bin/env python3
"""Write site/uk/data/shapes.json, councils.json and pc/*.json (the UK map and the postcode lookup).

  python3 tools/uk/build_map.py <checkout of github.com/mysociety/2025-constituencies> [--out site/uk/data]

Needs geopandas, shapely 2.1+ and pyarrow. Run it again only when boundaries or postcodes change. Coordinates are British
National Grid in units of 100 metres, with y counted down from the top so an SVG can use them as they are.
"""
import argparse, csv, glob, json, os
import geopandas as gpd, pandas as pd, shapely

TOP = 1230000
NATION = {'England': 'E', 'Scotland': 'S', 'Wales': 'W', 'Northern Ireland': 'N'}


def text(v):
    return v if isinstance(v, str) else None


def path(geom, smallest=3e5):
    """An SVG path. Islands under 0.3 square kilometres are left out, except when they are the whole area."""
    polys = [p for p in getattr(geom, 'geoms', [geom]) if p.geom_type == 'Polygon']
    polys.sort(key=lambda p: -p.area)
    out = []
    for i, poly in enumerate(polys):
        if i and poly.area < smallest:
            continue
        for ring in [poly.exterior, *poly.interiors]:
            pts = []
            for x, y in ring.coords:
                q = (round(x / 100), round((TOP - y) / 100))
                if not pts or pts[-1] != q:
                    pts.append(q)
            if len(pts) < 4:
                continue
            (px, py), steps = pts[0], []
            start = 'M%d %dl' % pts[0]
            for x, y in pts[1:-1]:
                steps.append('%d %d' % (x - px, y - py))
                px, py = x, y
            out.append(start + ' '.join(steps).replace(' -', '-') + 'z')
    return ''.join(out)


def simplify(frame):
    """Simplify all areas together, so neighbours keep one shared border."""
    frame['geometry'] = shapely.force_2d(shapely.coverage_simplify(shapely.set_precision(frame.geometry.values, 1.0), 250))
    return frame


def save(file, data):
    with open(file, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('source')
    ap.add_argument('--out', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../site/uk/data'))
    a = ap.parse_args()
    src = os.path.join(a.source, 'data/packages')
    os.makedirs(os.path.join(a.out, 'pc'), exist_ok=True)

    uk = simplify(gpd.read_parquet(src + '/parliament_con_2025/parl_constituencies_2025.parquet').to_crs(27700))
    # The official Bristol North West boundary runs far out into the Bristol Channel. Trim that strip of open sea.
    sea = uk.name == 'Bristol North West'
    uk.loc[sea, 'geometry'] = uk.loc[sea, 'geometry'].intersection(shapely.box(350300, 0, 700000, 1300000))
    layer = 'uk-wpc-hex-v1.0-july-2023'
    hexes = gpd.read_file(a.source + '/data/raw/hex/' + layer + '.gpkg', layer=layer)
    centre = {r['3CODE']: r.geometry.centroid for _, r in hexes.iterrows()}
    seats = []
    for _, r in uk.sort_values('name').iterrows():
        label, h = r.geometry.representative_point(), centre[r.three_code]
        seats.append([r.three_code, r['name'], NATION[r.nation], r.region, None if pd.isna(r.electorate) else int(r.electorate),
                      [round(h.x), round(h.y)], [round(label.x / 100), round((TOP - label.y) / 100)], path(r.geometry), text(r.name_cy), r.gss_code])

    dev = simplify(gpd.read_parquet(src + '/senedd_scottish_parliament_2026_constituencies/devolved_constituencies_2026.parquet').to_crs(27700))
    areas = [[r.three_code, r['name'], NATION[r.country], text(r.region_name), path(r.geometry), r.gss] for _, r in dev.sort_values('name').iterrows()]
    save(os.path.join(a.out, 'shapes.json'), {'seats': seats, 'areas': areas})

    # Councils in England, Scotland and Wales (names as of May 2023) and the council of every postcode, from OS Code-Point Open.
    raw = a.source + '/data/raw/external/'
    lad = pd.read_parquet(raw + 'Local_Authority_Districts_May_2023_UK_BFC_V2_179125415192200502.parquet', columns=['LAD23CD', 'LAD23NM'])
    lad = lad[lad.LAD23CD.str[0] != 'N'].sort_values('LAD23CD')
    number = {code: i for i, code in enumerate(lad.LAD23CD)}
    council = {}
    for file in glob.glob(raw + 'codepo/csv/*.csv'):
        with open(file, encoding='utf-8') as f:
            for r in csv.reader(f):
                council[r[0].replace(' ', '')] = number.get(r[8], -1)

    # One postcode file for each first letter: {"AB10 1": [[seat, Scottish or Welsh area, "ABAD..", council number]]}
    pc = pd.read_parquet(src + '/uk_parliament_2025_postcode_lookup/postcodes_with_con.parquet')
    own = pd.read_parquet(src + '/senedd_scottish_parliament_2026_postcode_lookup/postcode_lookup_minimal.parquet').set_index('postcode').gss
    pc['seat'] = pc.short_code.str[-3:]
    pc['area'] = pc.postcode.map(own).map({x[5]: x[0] for x in areas}).fillna('')
    pc['council'] = pc.postcode.str.replace(' ', '').map(council).fillna(-1).astype(int)
    pc['first'], pc['sector'], pc['unit'] = pc.postcode.str[0], pc.postcode.str[:-2], pc.postcode.str[-2:]
    for letter, rows in pc.groupby('first'):
        out = {}
        for (sector, seat, area, num), units in rows.groupby(['sector', 'seat', 'area', 'council']).unit:
            out.setdefault(sector, []).append([seat, area, ''.join(sorted(units)), int(num)])
        save(os.path.join(a.out, 'pc', letter + '.json'), out)
    # The councils inside each seat, biggest first. Slivers under 1 in 100 of the seat's postcodes are left out.
    inside = {}
    for seat, rows in pc[pc.council >= 0].groupby('seat').council:
        inside[seat] = [int(c) for c, n in rows.value_counts().items() if n >= len(rows) / 100]
    save(os.path.join(a.out, 'councils.json'), {'names': list(lad.LAD23NM), 'seats': inside})
    print('%d seats, %d Scottish and Welsh areas, %d postcodes' % (len(seats), len(areas), len(pc)))


if __name__ == '__main__':
    main()
