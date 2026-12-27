"""Tải dữ liệu thô của TP Đà Nẵng về data/raw/danang (bước 1/3; bước 2: prepare_danang.py, bước 3: load_data.py).

Cài thêm duckdb để đọc Overture:  pip install duckdb
Chạy từ thư mục gốc repo:         python scripts/fetch_danang.py [osm_poi] [osm_duong] [overture] [ranh_gioi] [dan_so]
(dan_so cần ranh_gioi tải trước, vì ghép theo mã gisServerId của từng xã)
Không ghi tên phần nào thì tải tất cả. File đã tải xong được giữ lại; xóa file nếu muốn tải mới.
"""

import gzip
import http.client
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

RAW = Path("data/raw/danang")
AGENT = {"User-Agent": "marlens-data-fetch/1.0", "Accept-Encoding": "gzip"}
OVERPASS = "https://overpass-api.de/api/interpreter"
KHUNG = (107.1, 14.9, 108.8, 16.3)  # đất liền Đà Nẵng, Cù Lao Chàm

VUNG = 'area["ISO3166-2"="VN-DN"]->.a;'
QL_POI = f"""[out:json][timeout:300];{VUNG}(
nwr(area.a)[~"^(amenity|shop|tourism|leisure|healthcare|historic|office|craft|industrial)$"~"."];
nwr(area.a)[name][~"^(aeroway|railway)$"~"^(aerodrome|station)$"];
nwr(area.a)[name][highway=bus_stop];
nwr(area.a)[name][landuse=industrial];
nwr(area.a)[name][man_made=works];
);out tags center;"""
# Mạng đường cỡ 40 MB, tải một lần hay bị ngắt giữa chừng nên chia theo loại đường
QL_DUONG = [
    f"[out:json][timeout:600];{VUNG}way(area.a)[highway{dk}];out tags geom;"
    for dk in ("=residential", "=service", "~'^(track|path|footway)$'", "!~'^(residential|service|track|path|footway)$'")
]
QL_DUONG[-1] = QL_DUONG[-1].replace("[highway!~", "[highway][highway!~")

REPO = "https://raw.githubusercontent.com/thanglequoc/vietnamese-provinces-database/master"
# Bản lưu thuộc tính từng xã của cổng sapnhap.bando.com.vn (Bộ Nông nghiệp và Môi trường): tên, diện tích, dân số
SAPNHAP = "dataset-generation-scripts/resources/gis/sapnhapbando_geojson"
SAPNHAP_DN = range(1873, 1967)  # Đà Nẵng nằm ở xa1873..xa1966; không đủ 94 thì quét cả thư mục


def tai(url: str, data: bytes | None = None, timeout: int = 660) -> bytes:
    req = urllib.request.Request(url, data=data, headers=AGENT)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        b = r.read()
    return gzip.decompress(b) if b[:2] == b"\x1f\x8b" else b


def overpass(ql: str) -> list[dict]:
    """Gọi Overpass, thử lại khi máy chủ bận hoặc đứt kết nối."""
    body = urllib.parse.urlencode({"data": ql}).encode()
    for lan in range(10):
        try:
            d = json.loads(tai(OVERPASS, body))
            if d.get("remark"):  # Overpass báo hết giờ/bộ nhớ trong "remark", dữ liệu bị cắt
                raise ValueError(d["remark"])
            return d["elements"]
        except (urllib.error.URLError, http.client.HTTPException, ValueError, TimeoutError, ConnectionError) as e:
            print(f"Overpass lần {lan + 1}: {e}", flush=True)
            time.sleep(20 + 10 * lan)
    raise SystemExit("Overpass không trả dữ liệu, thử lại sau")


def ghi(ten: str, ds: list) -> None:
    (RAW / ten).write_text(json.dumps(ds, ensure_ascii=False), encoding="utf-8")
    print(f"{ten}: {len(ds)} đối tượng")


def osm_poi() -> None:
    ghi("osm_poi.json", overpass(QL_POI))


def osm_duong() -> None:
    ghi("osm_duong.json", [x for ql in QL_DUONG for x in overpass(ql)])


def ban_overture() -> str:
    """Bản phát hành Overture mới nhất: đọc catalog STAC, không được thì liệt kê thẳng trên S3."""
    try:
        links = json.loads(tai("https://stac.overturemaps.org/catalog.json"))["links"]
        return max(x["href"].split("/")[-2] for x in links if x["rel"] == "child")
    except (urllib.error.URLError, http.client.HTTPException, TimeoutError, ConnectionError):
        xml = tai("https://overturemaps-us-west-2.s3.us-west-2.amazonaws.com/?list-type=2&prefix=release/&delimiter=/")
        return max(re.findall(r"<Prefix>release/([^/<]+)/</Prefix>", xml.decode()))


def overture() -> None:
    import duckdb

    ban = ban_overture()
    nguon = f"s3://overturemaps-us-west-2/release/{ban}/theme=places/type=place/*"
    x0, y0, x1, y1 = KHUNG
    con = duckdb.connect()
    con.execute("INSTALL httpfs; LOAD httpfs; INSTALL spatial; LOAD spatial; SET s3_region='us-west-2'")
    out = (RAW / "overture.json").as_posix()
    con.execute(f"""COPY (
        SELECT id, names.primary AS ten, basic_category AS nhom, confidence AS tin_cay,
               taxonomy.primary AS phan_loai, taxonomy.hierarchy AS phan_loai_cha,
               addresses[1].freeform AS dia_chi, sources[1].dataset AS bo_du_lieu,
               ST_X(geometry) AS lng, ST_Y(geometry) AS lat, '{ban}' AS ban
        FROM read_parquet('{nguon}')
        WHERE bbox.xmin BETWEEN {x0} AND {x1} AND bbox.ymin BETWEEN {y0} AND {y1}
        ) TO '{out}' (FORMAT json, ARRAY true)""")
    print(f"{out}: bản {ban}")


def cay_repo() -> list[str]:
    cay = json.loads(tai("https://api.github.com/repos/thanglequoc/vietnamese-provinces-database/git/trees/master?recursive=1"))
    return [x["path"] for x in cay["tree"]]


def ranh_gioi() -> None:
    ten = [p for p in cay_repo() if p.startswith("json/geojson/48_") and "/wards/" in p]
    feats = [json.loads(tai(f"{REPO}/{urllib.parse.quote(p)}"))["features"][0] for p in ten]
    ghi("ranh_gioi_xa.json", feats)


def dan_so() -> None:
    """Thuộc tính 94 xã của cổng sapnhap.bando.com.vn (a07_dt diện tích km², a08_ds dân số), ghép theo gisServerId."""
    can = {f["properties"]["gisServerId"] for f in json.loads((RAW / "ranh_gioi_xa.json").read_text(encoding="utf-8"))}
    co = {}

    def lay(ten: str) -> None:
        for f in json.loads(tai(f"{REPO}/{SAPNHAP}/{ten}"))["features"]:
            if f["properties"].get("a02_xa") in can:
                co[f["properties"]["a02_xa"]] = f["properties"]

    for i in SAPNHAP_DN:
        lay(f"xa{i}.geojson")
    if len(co) < len(can):
        print(f"Mới thấy {len(co)}/{len(can)} xã, quét cả thư mục (khoảng 3.300 file)")
        for p in cay_repo():
            if p.startswith(f"{SAPNHAP}/xa") and len(co) < len(can):
                lay(p.rsplit("/", 1)[1])
    if len(co) < len(can):
        raise SystemExit(f"Chỉ tìm được {len(co)}/{len(can)} xã trên bản lưu cổng sắp xếp")
    ghi("sapnhap_xa.json", sorted(co.values(), key=lambda p: p["a02_xa"]))


PHAN = {
    "osm_poi": (osm_poi, "osm_poi.json"),
    "osm_duong": (osm_duong, "osm_duong.json"),
    "overture": (overture, "overture.json"),
    "ranh_gioi": (ranh_gioi, "ranh_gioi_xa.json"),
    "dan_so": (dan_so, "sapnhap_xa.json"),
}

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    RAW.mkdir(parents=True, exist_ok=True)
    for phan in sys.argv[1:] or PHAN:
        ham, file = PHAN[phan]
        if (RAW / file).exists():
            print(f"Đã có {file}, bỏ qua")
        else:
            ham()
