"""Build data/gazetteer/mp_villages.csv.gz: every official village of Madhya Pradesh with its tehsil
(eSAKSHI calls it a block) and, where OpenStreetMap knows the village, a position. Run by hand now and then, not on every refresh:

    python -m janhisab.gazetteer lists VILLAGES.json              # about an hour, one request at a time
    python -m janhisab.gazetteer build VILLAGES.json OVERTURE.parquet

VILLAGES.json: the district > block > village lists behind eSAKSHI's public form.
OVERTURE.parquet: the 'division' file of an Overture Maps release (places from OpenStreetMap, ODbL):
https://overturemaps-us-west-2.s3.amazonaws.com/?prefix=release/  theme=divisions/type=division
"""
import csv
import gzip
import json
import sys
import time
from collections import defaultdict
from statistics import median

from rapidfuzz import fuzz, process

from .db import ROOT
from .places import GAZETTEER, clean, km, similarity, sound

API = "https://mplads.mospi.gov.in/rest/PreLoginCitizenWorkRcmdRest/"
BLOCK_RADIUS_KM = 40      # a village this far from the middle of its block is a namesake elsewhere


def fetch_lists(out, state="Madhya Pradesh", pause=20.0):
    """Download the lists. The server limits how often it may be asked, so go slowly, wait two minutes
    whenever it says so, and carry on from what is already in the file."""
    import os

    import requests
    from .ingest.esakshi_api import BASE, HEADERS
    s = requests.Session()
    s.headers.update(HEADERS)

    def post(url, body):
        for attempt in range(8):
            r = s.post(url, data=json.dumps(body), timeout=90)
            if r.status_code == 429 or r.status_code >= 500:
                time.sleep(120)
                continue
            r.raise_for_status()
            time.sleep(pause)
            return r.json()
        raise SystemExit(f"{url} keeps refusing; run again later to continue.")

    rows = json.load(open(out, encoding="utf-8")) if os.path.exists(out) else []
    have = {r["block"]["BLOCK_ID"] for r in rows}
    sid = next(x["STATE_ID"] for x in post(BASE + "getStateData", {}) if x["STATE_NAME"].strip() == state)
    for d in post(API + "getDistrictByState", {"stateId": sid}):
        for b in post(API + "getBlockByDistrict", {"districtId": d["DISTRICT_ID"]}):
            if b["BLOCK_ID"] in have:
                continue
            rows.append({"district": d["DISTRICT_NAME"], "block": b,
                         "villages": post(API + "getVillageByBlock", {"blockId": b["BLOCK_ID"]})})
            with open(out + ".tmp", "w", encoding="utf-8") as f:
                json.dump(rows, f, ensure_ascii=False)
            os.replace(out + ".tmp", out)
    print(f"{len(rows)} blocks, {sum(len(r['villages']) for r in rows)} villages")


def osm_places(parquet):
    """Named places inside Madhya Pradesh, on a coarse grid."""
    import duckdb
    rows = duckdb.sql(f"""SELECT names.primary, (bbox.ymin + bbox.ymax) / 2, (bbox.xmin + bbox.xmax) / 2,
            subtype = 'locality', class IN ('town', 'city') FROM read_parquet('{parquet}')
        WHERE country = 'IN' AND region = 'IN-MP' AND subtype IN ('locality', 'neighborhood')
          AND names.primary IS NOT NULL""").fetchall()
    return [(n, (la, lo), loc, town) for n, la, lo, loc, town in rows if clean(n)]


def geocode(lists, places):
    """Position for each official village. The middle of each block is worked out first, from its
    villages whose names are rare in the state; then each village takes the best-named place near it."""
    by_sound = defaultdict(list)
    for p in places:
        by_sound[sound(p[0])].append(p)
    out = []
    for b in lists:
        names = [v["VILLAGE_NAME"] for v in b["villages"]]
        rare = [p[1] for n in names if len(by_sound.get(sound(n), [])) in (1, 2) for p in by_sound[sound(n)]]
        if len(rare) < 3:
            out += [(b, v, None, None) for v in b["villages"]]
            continue
        mid = (median(x[0] for x in rare), median(x[1] for x in rare))
        for _ in range(3):                          # drop far-off namesakes and re-centre
            close = [x for x in rare if km(x, mid) <= BLOCK_RADIUS_KM]
            if not close:
                break
            mid = (median(x[0] for x in close), median(x[1] for x in close))
        near = [p for p in places if abs(p[1][0] - mid[0]) < .4 and abs(p[1][1] - mid[1]) < .45
                and km(p[1], mid) <= BLOCK_RADIUS_KM]
        keys = [sound(p[0]) for p in near]
        for v in b["villages"]:
            n = v["VILLAGE_NAME"]
            c = process.extract(sound(n), keys, scorer=fuzz.ratio, limit=10, score_cutoff=80)
            s = sorted(((similarity(n, near[i][0]) + (1 if near[i][2] else 0) - km(near[i][1], mid) / 40, i)
                        for _, _, i in c), reverse=True)
            hit = near[s[0][1]] if s and s[0][0] >= 88 else None
            out.append((b, v, hit[1] if hit else None, hit[0] if hit else None))
    return out


def assembly_seats():
    """[(id, bounding box, rings)] from the site's own boundary file."""
    out = []
    for f in json.loads((ROOT / "data" / "boundaries" / "mp_assembly.geojson").read_text(encoding="utf-8"))["features"]:
        g = f["geometry"]
        rings = g["coordinates"] if g["type"] == "Polygon" else [r for p in g["coordinates"] for r in p]
        xs, ys = [p[0] for r in rings for p in r], [p[1] for r in rings for p in r]
        out.append((f["properties"]["id"], (min(xs), min(ys), max(xs), max(ys)), rings))
    return out


def seat_at(seats, at):
    y, x = at
    for sid, (x0, y0, x1, y1), rings in seats:
        if x0 <= x <= x1 and y0 <= y <= y1:
            inside = False
            for r in rings:
                for (ax, ay, *_), (bx, by, *_) in zip(r, r[1:]):
                    if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
                        inside = not inside
            if inside:
                return sid
    return ""


# Districts made after the 2008 delimitation, by the assembly seats they took over.
NEW_DISTRICTS = {"Pandhurna": ("Pandhurna", "Saunsar", "Sausar"), "Niwari": ("Niwari", "Prithvipur"),
                 "Maihar": ("Maihar", "Amarpatan"), "Mauganj": ("Mauganj", "Deotalab", "Devtalab"),
                 "Singrauli": ("Singrauli", "Chitrangi", "Devsar"),
                 "Agar-Malwa": ("Susner", "Agar"), "Alirajpur": ("Alirajpur", "Jobat")}
RENAMED = {"hoshangabad": "Narmadapuram", "east nimar": "Khandwa", "west nimar": "Khargone", "ashok nagar": "Ashoknagar"}


def fill_from_osm(lists, places, seats):
    """Rows for districts whose official list is missing (or may be cut short: the last one fetched),
    straight from OpenStreetMap. The assembly seat stands in for the tehsil."""
    cons = {c["id"]: c for c in json.loads((ROOT / "data" / "boundaries" / "mp_assembly.geojson").read_text(encoding="utf-8"))["features"]
            for c in [c["properties"]]}
    have = {clean(x["district"]) for x in lists} - ({clean(lists[-1]["district"])} if lists else set())
    out = []
    for name, at, _, town in places:
        sid = "" if town else seat_at(seats, at)
        if not sid:
            continue
        ac = cons[sid]
        old = clean(ac["district"])
        d = next((n for n, acs in NEW_DISTRICTS.items() if ac["name"] in acs), RENAMED.get(old, old.title()))
        if clean(d) not in have:
            out.append([d, ac["name"], f"o:{at[0]:.4f},{at[1]:.4f}", name, "%.4f" % at[0], "%.4f" % at[1], sid, "village", "osm"])
    return out


def build(lists_file, parquet, out=GAZETTEER):
    lists = json.load(open(lists_file, encoding="utf-8"))
    seats = assembly_seats()
    places = osm_places(parquet)
    rows = geocode(lists, places)
    out.parent.mkdir(parents=True, exist_ok=True)
    with gzip.GzipFile(out, "wb", mtime=0) as g:
        import io
        w = csv.writer(t := io.TextIOWrapper(g, encoding="utf-8", newline=""))
        w.writerow(["district", "tehsil", "village_id", "village", "lat", "lon", "ac_id", "kind", "source"])
        for b, v, at, _ in rows:
            w.writerow([b["district"], b["block"]["BLOCK_NAME"].strip(), v["VILLAGE_ID"], v["VILLAGE_NAME"].strip(),
                        *(("%.4f" % at[0], "%.4f" % at[1], seat_at(seats, at)) if at else ("", "", "")), "village", "esakshi"])
        placed = [(at, b) for b, _, at, _ in rows if at]
        for n, at, _, town in places:              # towns are not in the village lists; borrow the nearest village's district
            if town:
                b = min(placed, key=lambda p: km(p[0], at))[1]
                w.writerow([b["district"], b["block"]["BLOCK_NAME"].strip(), "t:" + clean(n).replace(" ", "-"), n,
                            "%.4f" % at[0], "%.4f" % at[1], seat_at(seats, at), "town", "osm"])
        extra = fill_from_osm(lists, places, seats)
        w.writerows(extra)
        t.flush()
    n = sum(1 for r in rows if r[2])
    print(f"{len(rows)} villages, {n} with a position ({n / max(1, len(rows)):.0%}); "
          f"{len(extra)} more from OpenStreetMap for {len({r[0] for r in extra})} districts")


if __name__ == "__main__":
    t0 = time.time()
    if sys.argv[1] == "lists":
        fetch_lists(sys.argv[2])
    else:
        build(sys.argv[2], sys.argv[3])
    print(f"{time.time() - t0:.0f}s")
