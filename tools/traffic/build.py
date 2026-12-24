#!/usr/bin/env python3
"""Extract Seoul T Data's Teheran-ro road links and C-ITS MAP reference geometry."""

import argparse
import csv
import hashlib
import json
import math
import sys
from collections import defaultdict, deque
from pathlib import Path
from statistics import median

import requests
from pyproj import Transformer


TOOLS = Path(__file__).resolve().parent
OUTPUT = TOOLS.parents[1] / "public" / "city" / "cits.json"
BASE = "https://t-data.seoul.go.kr"
DETAIL = BASE + "/dataprovide/trafficdataviewfile.do?data_id="
DOWNLOAD = BASE + "/dataprovide/download.do?id="
POLICY = BASE + "/userguide/trafficpolicy.do"
TOPIS = "서울특별시 교통정보시스템(TOPIS) 미래첨단교통과"
SEOUL = "서울특별시 미래첨단교통과"
FILES = {
    6: (10199, "서울시 노드 정보", TOPIS),
    7: (10200, "서울시 표준링크 정보", TOPIS),
    10144: (11346, "교차로 MAP 정보", SEOUL),
    10145: (11347, "Map 차로 정보", SEOUL),
    10146: (11348, "신호연결 MAP 정보", SEOUL),
    10147: (11349, "노드 Map 정보 서비스", SEOUL),
}
ORIGIN = 204259.5656339416, 544977.6856929135
REPROJECT = Transformer.from_crs(4326, 5186, always_xy=True)
SAMSEONG, SEOLLEUNG, YEOKSAM = 1220040300, 1220035900, 1220032700
ACTIONS = {"S": "Straight", "L": "Left", "R": "Right", "U": "UTurn"}
ANGLE = {"S": 0, "L": -90, "R": 90, "U": 180}
BAD_TARGETS = {
    (2971, 5, 24), (2971, 6, 25), (2971, 62, 21), (2971, 62, 22),
    (2971, 63, 23), (2971, 64, 24), (2971, 65, 25),
}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def acquire(cache, allow_updated):
    """Check exact file hashes. Download missing files only after verifying their BY notices."""
    hashes = {}
    for line in (TOOLS / "sources.sha256").read_text(encoding="ascii").splitlines():
        digest, filename = line.split()
        hashes[filename] = digest
    cache.mkdir(parents=True, exist_ok=True)
    sources = []
    for dataset, (file_id, title, author) in FILES.items():
        path = cache / f"{dataset}.csv"
        url = DETAIL + str(dataset)
        if not path.exists():
            page = requests.get(url, timeout=40)
            page.raise_for_status()
            body = page.content.decode("utf-8-sig")
            require(title in body and f'<option value="{file_id}">' in body,
                    f"Source listing changed, review {url}")
            require('alt="저작자 표시(BY)"' in body and 'images/cc_by.png' in body,
                    f"Review current licensing before redistributing {url}")
            data = requests.get(DOWNLOAD + str(file_id), timeout=120)
            data.raise_for_status()
            require(b"," in data.content[:200] and b"<html" not in data.content[:500].lower(),
                    f"Unexpected file type from {url}")
            path.write_bytes(data.content)
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        if digest != hashes[path.name]:
            require(allow_updated, f"{path} differs from the reference snapshot. Review before --allow-updated.")
            print(f"Changed source {digest}  {path.name}", file=sys.stderr)
        sources.append(dict(id=dataset, fileId=file_id, title=title, author=author, url=url,
                            license="CC BY", sha256=digest))
    return sources


def rows(cache, dataset):
    with (cache / f"{dataset}.csv").open(encoding="utf-8-sig", newline="") as stream:
        yield from csv.DictReader(stream)


def whole(value):
    f = float(value)
    require(f.is_integer(), f"Non-integer value {value}")
    return int(f)


def rotate(east, north):
    return 0.93367 * east + 0.35813 * north, 0.35813 * east - 0.93367 * north


def position(lon, lat):
    e, n = REPROJECT.transform(float(lon), float(lat), errcheck=True)
    return rotate(e - ORIGIN[0], n - ORIGIN[1])


def point(x, z):
    return [round(x, 2), round(z, 2)]


def pairwise(seq):
    return zip(seq, seq[1:])


def path(links, start, finish):
    queue = deque([(start, [])])
    visited = {start}
    while queue:
        node, chain = queue.popleft()
        if node == finish:
            return chain
        for link in links[node]:
            if link["to"] not in visited:
                queue.append((link["to"], chain + [link]))
                visited.add(link["to"])
    raise ValueError(f"No Teheran-ro route from {start} to {finish}")


def mainline(cache):
    links = defaultdict(list)
    for r in rows(cache, 7):
        if r["도로명"] == "테헤란로" and r["도로사용코드명"] == "사용":
            a, b = int(r["시작노드ID"]), int(r["종료노드ID"])
            links[a].append({"id": int(r["표준링크ID"]), "from": a, "to": b,
                             "linkId": int(r["링크ID"]), "sequence": int(r["표준링크순서"]),
                             "length": whole(r["지도거리"]), "lanes": int(r["차로수"]),
                             "speed": int(r["최고제한속도"])})
    west = path(links, SAMSEONG, YEOKSAM)
    east = path(links, YEOKSAM, SAMSEONG)
    chain = [SAMSEONG] + [link["to"] for link in west]
    require(chain == [SAMSEONG] + [link["from"] for link in reversed(east)],
            "West/east route mismatch")
    require(len(chain) == 16 and SEOLLEUNG in chain, "Expected 16 nodes via Seolleung")
    stops = {}
    for r in rows(cache, 6):
        i = int(r["노드ID"])
        if i in chain:
            x, z = point(*position(r["X좌표"], r["Y좌표"]))
            stops[i] = dict(id=i, name=r["노드명"], x=x, z=z)
    nodes = [stops[i] for i in chain]
    coordinates = [(n["x"], n["z"]) for n in nodes]
    for (a, b), link in zip(pairwise(coordinates), west):
        require(a[0] > b[0] and abs(a[1]) < 10 and abs(b[1]) < 10,
                "Main road is outside its expected axis")
        require(abs(math.dist(a, b) - link["length"]) < 1, f"Distance error {link['id']}")
    for direction in (west, east):
        indexes = defaultdict(list)
        for link in direction:
            indexes[link["linkId"]].append(link["sequence"])
        for steps in indexes.values():
            require(steps == list(range(1, len(steps) + 1)), f"Link order mismatch {steps}")
        require(sum(l["length"] for l in direction) == 2485, "Route length changed")
        require(all(l["lanes"] == 4 and l["speed"] == 60 for l in direction),
                "Review new lane or speed limits")
    print(f"Route {len(chain)} nodes {len(west)}+{len(east)} links, "
          f"{sum(math.dist(a,b) for a,b in pairwise(coordinates)):.2f} m in projections")
    return dict(name="테헤란로", nodes=nodes, west=west, east=east)


def maneuvers(value):
    rest = value.replace(",", "").strip()
    result = ""
    for code, name in ACTIONS.items():
        token = f"maneuver{name}Allowed"
        if token in rest:
            result += code
            rest = rest.replace(token, "")
    require(not rest.strip(), f"Unrecognized maneuver {value}")
    return result


def norm(degrees):
    return (degrees + 180) % 360 - 180


def outward(points):
    x0, z0 = points[0]
    x1, z1 = points[-1]
    return math.degrees(math.atan2(z1 - z0, x1 - x0))


def build_lane(center, offsets, attrs):
    """J2735 NodeListXY uses cumulative east/north offsets in centimetres."""
    points = []
    east, north = 0, 0
    offsets.sort()
    first = offsets[0][0]
    require(first in (0, 1) and len(offsets) >= 2, "Review node indexing")
    for idx, (order, dx, dy) in enumerate(offsets, first):
        require(order == idx and (dx or dy), f"Invalid offset {order} at {center}")
        east += dx
        north += dy
        x, z = rotate(east / 100, north / 100)
        points.append(point(center[0] + x, center[1] + z))
    require(math.dist(points[0], center) < math.dist(points[-1], center),
            f"Unexpected lane orientation at {center}")
    require(all(0.5 < math.dist(a, b) < 51 for a, b in pairwise(points)),
            f"Unexpected point spacing at {center}")
    angle = outward(points)
    quarter = round(angle / 90)
    require(abs(angle - 90 * quarter) < 25, f"Ambiguous approach angle {angle}")
    return {**attrs, "side": "ESWN"[quarter % 4], "orderBase": first, "points": points}


def stop_bar(side, lanes, width):
    """Fit a line to the outside two lane heads and extend by half a lane at each end."""
    a = lanes[0]["points"][0]
    b = lanes[-1]["points"][0]
    if len(lanes) > 1:
        dx, dz = b[0] - a[0], b[1] - a[1]
    else:
        p = lanes[0]["points"][1]
        dx, dz = p[1] - a[1], a[0] - p[0]
    if (dz if side in "EW" else dx) < 0:
        dx, dz = -dx, -dz
    factor = width / (2 * math.hypot(dx, dz))
    stop = [point(a[0] - dx * factor, a[1] - dz * factor),
            point(b[0] + dx * factor, b[1] + dz * factor)]
    return stop


def approaches(lanes, width):
    result = []
    for side in "EWNS":
        incoming = [l for l in lanes if l["side"] == side and l["inbound"]]
        if not incoming:
            continue
        axis = 1 if side in "EW" else 0
        incoming.sort(key=lambda l: l["points"][0][axis])
        # U-turn pockets often start dozens of metres before the junction.
        # Split across islands instead of drawing a bar through a slip road.
        runs = []
        for lane in incoming:
            if lane["moves"] == "U":
                continue
            if not runs or math.dist(runs[-1][-1]["points"][0], lane["points"][0]) > 6:
                runs.append([])
            runs[-1].append(lane)
        require(runs, f"No through approach on {side}")
        runs.sort(key=len, reverse=True)
        stop = stop_bar(side, runs[0], width)
        x, z = point(*[(a + b) / 2 for a, b in zip(*stop)])
        result.append(dict(side=side, x=x, z=z, ids=[l["id"] for l in incoming],
                           stop=stop, stopIds=[l["id"] for l in runs[0]],
                           separateIds=[l["id"] for run in runs[1:] for l in run]))
    return result


def intersections(cache, route):
    centers, maps = {}, {}
    for r in rows(cache, 10144):
        x, z = position(r["MAP_CTPT_INT_LOT"], r["MAP_CTPT_INT_LAT"])
        if math.hypot(max(-1113 - x, x - 1422, 0), z) > 300:
            continue
        i = int(r["ITST_ID"])
        require(i not in centers, f"Duplicate intersection {i}")
        centers[i] = (x, z)
        width = whole(r["LANE_WIDTH"]) / 100
        require(2.4 <= width <= 3.2, f"Review lane width {width} m")
        speeds = [int(v) for v in r["LIMIT_SPED"].split(",")]
        maps[i] = dict(id=i, name=r["ITST_NM"], x=round(x, 2), z=round(z, 2),
                       main=abs(z) <= 10, laneWidth=width, speedCodes=speeds)
    attrs, offsets, links = defaultdict(dict), defaultdict(list), defaultdict(list)
    for r in rows(cache, 10145):
        i = int(r["ITST_ID"])
        if i not in maps:
            continue
        n = whole(r["LANE_ID"])
        require(n not in attrs[i] and r["PERM_DRC_CD"] in ("0", "1"), f"Review lane {(i,n)}")
        mode = r["LANE_TYPE_CD"].strip()
        attrs[i][n] = dict(id=n, inbound=r["PERM_DRC_CD"] == "0",
                           typeCode=whole(mode) if mode else None,
                           moves=maneuvers(r["LANE_PERM_MUVR_CN"]))
    for r in rows(cache, 10146):
        i = int(r["ITST_ID"])
        if i not in maps:
            continue
        a, b = whole(r["LANE_ID"]), whole(r["LANE_CNNC_ID"])
        require(attrs[i][a]["inbound"], f"Expected an inbound source lane {(i,a)}")
        valid = not attrs[i][b]["inbound"]
        move = maneuvers(r["SIGNL_PERM_MUVR_NM"])
        require(move in ANGLE, f"Invalid connection move {move}")
        links[i].append({"from": a, "to": b, "move": move,
                         "group": whole(r["SIGNLGROUP_CD"]), "valid": valid})
    for r in rows(cache, 10147):
        i = int(r["ITST_ID"])
        if i in maps:
            n = whole(r["LANE_ID"])
            offsets[i, n].append(tuple(whole(r[k]) for k in
                                 ("NODE_ORDR", "OFST_XAXS_CRDNT", "OFST_YAXS_CRDNT")))
    require(set(offsets) == {(i, n) for i in attrs for n in attrs[i]}, "Missing lane geometry")
    worst = 0
    for i, junction in maps.items():
        lanes = {n: build_lane(centers[i], offsets[i, n], attrs[i][n]) for n in sorted(attrs[i])}
        for n, lane in lanes.items():
            if lane["inbound"]:
                moves = {c["move"] for c in links[i] if c["from"] == n}
                require(moves and moves == set(lane["moves"]), f"Maneuver mismatch {(i,n)}")
        for c in links[i]:
            approach = outward(lanes[c["from"]]["points"]) + 180
            departure = outward(lanes[c["to"]]["points"])
            error = abs(norm(departure - approach - ANGLE[c["move"]]))
            require(error < 25, f"Turn geometry mismatch {i} {c}")
            worst = max(worst, error)
        junction["lanes"] = list(lanes.values())
        junction["connections"] = sorted(links[i], key=lambda c: (c["from"], c["to"], c["move"]))
        junction["approaches"] = approaches(junction["lanes"], junction["laneWidth"])
        if junction["main"]:
            same = [n["id"] for n in route["nodes"] if math.dist((n["x"], n["z"]), centers[i]) < 1]
            if same:
                junction["nodeId"] = same[0]
    invalid = {(i, c["from"], c["to"]) for i in maps for c in links[i] if not c["valid"]}
    require(invalid == BAD_TARGETS, f"Review changed target directions {invalid}")
    # These three records have precisely the same source anchor. Keep all IDs and vertices.
    require(centers[4165] == centers[22214] == centers[65534], "Check duplicate junction anchors")
    aliases = [22214, 65534]
    maps[4165]["aliases"] = aliases
    variants = []
    for i in aliases:
        variant = maps.pop(i)
        variant["aliasOf"] = 4165
        variants.append(variant)
    require(len({centers[i] for i in maps}) == len(maps), "Additional colocated records")
    print(f"Maximum movement angle error {worst:.2f} degrees")
    return sorted(maps.values(), key=lambda j: -j["x"]), variants


def check_stops(junctions):
    """Check absolute, rounded coordinates as the client will consume them."""
    gaps, distances, errors = [], [], []
    for j in junctions:
        by_id = {lane["id"]: lane for lane in j["lanes"]}
        pending = {n for n, lane in by_id.items() if lane["inbound"]}
        for a in j["approaches"]:
            for n in a["ids"]:
                pending.remove(n)
            (x1, z1), (x2, z2) = a["stop"]
            dx, dz = x2 - x1, z2 - z1
            offsets = {"E": a["x"] - j["x"], "W": j["x"] - a["x"],
                       "S": a["z"] - j["z"], "N": j["z"] - a["z"]}
            require(offsets[a["side"]] > 0, f"Wrong stop side at {j['id']}")
            distances.append(math.dist((a["x"], a["z"]), (j["x"], j["z"])))
            heads = [by_id[n]["points"][0] for n in a["stopIds"]]
            gaps.extend(math.dist(p, q) for p, q in pairwise(heads))
            for x, z in heads:
                errors.append(abs((x - x1) * dz - (z - z1) * dx) / math.hypot(dx, dz))
        require(not pending, f"Missing inbound approaches at {j['id']}")
    require(min(gaps) > 2.5 and max(gaps) < 5, "Unlikely lane spacing")
    require(min(distances) > 7 and max(distances) < 42, "Review estimated stop positions")
    require(max(errors) < 0.02, "Review alignment of estimated stop bars")
    print(f"Median lateral gap {median(gaps):.2f} m, stop distances "
          f"{min(distances):.2f}–{max(distances):.2f} m, max head deviation {max(errors):.3f} m")


def report(name, maps):
    lanes = [l for j in maps for l in j["lanes"]]
    links = [c for j in maps for c in j["connections"]]
    stats = (len(maps), len(lanes), sum(l["inbound"] for l in lanes),
             sum(len(l["points"]) for l in lanes), len(links),
             sum(c["valid"] for c in links), sum(len(j["approaches"]) for j in maps))
    print(f"{name} junctions, lanes, inbound, points, connections, valid, approaches = {stats}")
    return stats


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path.home() / ".cache" / "teheran" / "tdata")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--check", action="store_true", help="Compare to the output, without writing.")
    parser.add_argument("--allow-updated", action="store_true",
                        help="Evaluate a new, separately reviewed source snapshot.")
    args = parser.parse_args()
    sources = acquire(args.cache, args.allow_updated)
    route = mainline(args.cache)
    junctions, variants = intersections(args.cache, route)
    require(report("All", junctions + variants)[:6] == (21, 464, 253, 5187, 299, 292),
            "Recheck coverage of the selected area")
    require(report("Distinct", junctions) == (19, 428, 233, 4918, 275, 268, 60),
            "Review canonical intersections")
    main_roads = [j for j in junctions if j["main"]]
    require(report("Boulevard", main_roads) == (9, 269, 151, 3384, 170, 163, 30),
            "Review main intersections")
    check_stops(junctions)
    asset = dict(version=1, sources=sources, policy=POLICY,
                 changes="테헤란로 일대 발췌, 좌표 변환, 차로 복원, 연결 방향 검증, 정지선 추정",
                 route=route, junctions=junctions, variants=variants)
    data = (json.dumps(asset, ensure_ascii=False, separators=(",", ":"), allow_nan=False) + "\n").encode()
    require(len(data) < 500000, "Asset exceeds 500 kB")
    if args.check:
        require(args.output.read_bytes() == data, f"Stale asset {args.output}")
    else:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(data)
    print(f"{args.output} {len(data)} bytes sha256 {hashlib.sha256(data).hexdigest()}")


if __name__ == "__main__":
    main()
