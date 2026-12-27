"""Chuẩn hóa dữ liệu thô Đà Nẵng ra data/processed (bước 2/3, sau fetch_danang.py).

Cần shapely (pip install shapely). Chạy từ thư mục gốc repo: python scripts/prepare_danang.py
"""

import csv
import gzip
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from math import cos, hypot, radians
from pathlib import Path

from shapely import STRtree
from shapely.geometry import Point, shape

RAW = Path("data/raw/danang")
OUT = Path("data/processed")
MA_TINH = "48"


def doc(ten: str):
    return json.loads((RAW / ten).read_text(encoding="utf-8"))


def fc(features: list[dict]) -> str:
    return json.dumps(
        {"type": "FeatureCollection", "features": features}, ensure_ascii=False, separators=(",", ":")
    )


def diem(lng: float, lat: float, props: dict) -> dict:
    return {
        "type": "Feature",
        "geometry": {"type": "Point", "coordinates": [round(lng, 6), round(lat, 6)]},
        "properties": props,
    }


def khong_dau(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower().replace("đ", "d"))
    return " ".join(re.sub(r"[^a-z0-9]+", " ", "".join(c for c in s if not unicodedata.combining(c))).split())


# ---------- Xã/phường và dân số ----------

def xa_phuong() -> list[dict]:
    features = []
    for f in doc("ranh_gioi_xa.json"):
        p = f["properties"]
        features.append({
            "type": "Feature",
            "geometry": f["geometry"],
            "properties": {
                "ma_xa": str(p["code"]).zfill(5),
                "ten": p["name"],
                "loai": p["fullName"].removesuffix(p["name"]).strip(),
                "ma_tinh": MA_TINH,
            },
        })
    features.sort(key=lambda f: f["properties"]["ma_xa"])
    (OUT / "wards_danang.geojson").write_text(fc(features), encoding="utf-8")
    print(f"Xã/phường: {len(features)}", Counter(f["properties"]["loai"] for f in features))
    return features


# Cổng sapnhap.bando.com.vn lưu dân số kiểu số thập phân với dấu chấm ngăn nghìn ("201.240" thành 201,24), nên số
# có 0 ở cuối bị mất 0 (Thanh Khê hiện 20124). 14 xã dưới đây sửa bằng cách thêm lại số 0; mỗi số đã đối chiếu
# với số công bố trên báo và Wikipedia (khớp đúng sau khi thêm 0). Script kiểm tra số trên cổng chưa đổi.
SUA_SO_0 = {
    "20209": (20124, 201240), "20263": (8689, 86890), "20314": (8558, 85580), "20335": (368, 36800),
    "20401": (4237, 42370), "20467": (887, 8870), "20506": (2252, 22520), "20551": (4127, 41270),
    "20557": (3078, 30780), "20662": (333, 33300), "20704": (293, 2930), "20716": (306, 3060),
    "20848": (4228, 42280), "20977": (924, 9240),
}
NGUON_DS = "Cổng sắp xếp ĐVHC sapnhap.bando.com.vn (Bộ NN&MT)"  # trùng tên nguồn ở bảng nguon_du_lieu
KY_DS = "2025 (đề án sắp xếp ĐVHC cấp xã)"


def dan_so(wards: list[dict]) -> None:
    """Dân số và diện tích từng xã theo cổng sapnhap.bando.com.vn, ghép với ranh giới theo gisServerId."""
    cong = {p["a02_xa"]: p for p in doc("sapnhap_xa.json")}
    ma_cong = {str(f["properties"]["code"]).zfill(5): f["properties"]["gisServerId"] for f in doc("ranh_gioi_xa.json")}
    rows, da_sua = [], 0
    for f in wards:
        p = f["properties"]
        c = cong[ma_cong[p["ma_xa"]]]
        dt = float(c["a07_dt"])
        ghi_chu = ""
        if c["a08_ds"] is None:
            # Đặc khu Hoàng Sa: cổng không ghi dân số, không có dân thường trú nên ghi 0 (không xếp hạng MPI)
            ds, ghi_chu = 0, "Cổng không ghi dân số; không có dân thường trú"
        else:
            ds = int(c["a08_ds"])
            if p["ma_xa"] in SUA_SO_0:
                cu, moi = SUA_SO_0[p["ma_xa"]]
                if ds != cu:
                    raise SystemExit(f"{p['ma_xa']} {p['ten']}: cổng ghi {ds}, khác {cu} đã kiểm; xem lại SUA_SO_0")
                ds, ghi_chu, da_sua = moi, f"Cổng ghi {cu}, thêm số 0 cuối bị mất", da_sua + 1
        rows.append([p["ma_xa"], p["ten"], f"{dt:.2f}", ds, NGUON_DS, KY_DS, ghi_chu])
    if da_sua != len(SUA_SO_0):
        raise SystemExit(f"Chỉ sửa {da_sua}/{len(SUA_SO_0)} xã trong SUA_SO_0")
    with open(OUT / "population_danang.csv", "w", encoding="utf-8-sig", newline="") as fh:
        w = csv.writer(fh, lineterminator="\n")
        w.writerow(["ma_xa", "ten", "dien_tich_km2", "dan_so", "nguon", "ky", "ghi_chu"])
        w.writerows(rows)
    print(f"Dân số: {len(rows)} đơn vị (sửa số 0 cuối {da_sua}), tổng {sum(r[3] for r in rows):,} người, "
          f"{sum(float(r[2]) for r in rows):,.2f} km²")


# ---------- POI ----------

# 10 mã đầu dùng cho MPI (backend/app/mpi/nganh.json), giữ nguyên quy tắc của prepare_pois.py bản Hà Nội.
SHOP = {
    "supermarket": "sieu_thi", "mall": "tttm", "convenience": "tien_loi",
    "cosmetics": "my_pham", "perfumery": "my_pham",
    "houseware": "nha_cua", "furniture": "nha_cua", "interior_decoration": "nha_cua",
    "clothes": "thoi_trang", "shoes": "thoi_trang", "bag": "thoi_trang",
    "mobile_phone": "dien_tu", "electronics": "dien_tu", "computer": "dien_tu",
}
AMENITY = {
    "marketplace": "cho", "post_office": "buu_cuc",
    "restaurant": "an_uong", "cafe": "an_uong", "fast_food": "an_uong",
    "bar": "giai_tri", "pub": "giai_tri", "nightclub": "giai_tri", "karaoke_box": "giai_tri",
    "cinema": "giai_tri", "theatre": "giai_tri", "arts_centre": "giai_tri",
    "school": "giao_duc", "kindergarten": "giao_duc", "university": "giao_duc", "college": "giao_duc",
    "language_school": "giao_duc", "library": "giao_duc",
    "hospital": "y_te", "clinic": "y_te", "doctors": "y_te", "dentist": "y_te", "pharmacy": "y_te", "veterinary": "y_te",
    "bank": "ngan_hang", "atm": "ngan_hang", "bureau_de_change": "ngan_hang",
    "place_of_worship": "ton_giao", "monastery": "ton_giao", "grave_yard": "ton_giao",
    "townhall": "co_quan", "police": "co_quan", "fire_station": "co_quan", "courthouse": "co_quan",
    "community_centre": "co_quan", "public_building": "co_quan", "social_facility": "co_quan",
    "fuel": "giao_thong", "bus_station": "giao_thong", "ferry_terminal": "giao_thong", "parking": "giao_thong",
    "charging_station": "giao_thong", "taxi": "giao_thong",
}
TOURISM = {k: "luu_tru" for k in ("hotel", "guest_house", "hostel", "motel", "apartment", "camp_site", "chalet")} | {
    k: "du_lich" for k in ("attraction", "museum", "viewpoint", "gallery", "theme_park", "zoo", "aquarium", "artwork", "information", "picnic_site")
}
LEISURE = {k: "giai_tri" for k in (
    "park", "garden", "playground", "sports_centre", "stadium", "fitness_centre", "pitch", "swimming_pool",
    "golf_course", "water_park", "marina", "beach_resort", "nature_reserve", "track")}


def loai_poi(t: dict) -> str | None:
    if t.get("shop") in SHOP:
        return SHOP[t["shop"]]
    if loai := AMENITY.get(t.get("amenity")):
        return loai
    if loai := TOURISM.get(t.get("tourism")):
        return loai
    if "healthcare" in t:
        return "y_te"
    if t.get("office") in ("government", "diplomatic"):
        return "co_quan"
    if t.get("highway") == "bus_stop" or t.get("aeroway") == "aerodrome" or t.get("railway") == "station":
        return "giao_thong"
    if "historic" in t:
        return "du_lich"
    if loai := LEISURE.get(t.get("leisure")):
        return loai if t.get("name") else None  # bỏ sân, hồ bơi không tên (phần lớn là của nhà riêng)
    if "shop" in t and t["shop"] not in ("vacant", "no"):
        return "cua_hang_khac"
    return None


def dia_chi(t: dict) -> str | None:
    so_nha = " ".join(x for x in (t.get("addr:housenumber"), t.get("addr:street")) if x)
    return so_nha or t.get("addr:full") or None


def so_sao(t: dict) -> int | None:
    """Hạng sao của cơ sở lưu trú từ thẻ stars (ví dụ "4", "4S", "3.5"); không có hoặc lạ thì None."""
    m = re.match(r"\s*([1-7])(?![0-9])", t.get("stars") or "")
    return int(m[1]) if m else None


def toa_do(x: dict) -> tuple[float, float]:
    c = x.get("center", x)
    return c["lon"], c["lat"]


class ThuocXa:
    """Kiểm tra điểm có nằm trong 94 xã/phường không."""

    def __init__(self, wards):
        self.cay = STRtree([shape(f["geometry"]) for f in wards])

    def __call__(self, lng, lat):
        return len(self.cay.query(Point(lng, lat), predicate="intersects")) > 0


def poi(trong) -> None:
    features, dem, ngoai = [], Counter(), 0
    for x in doc("osm_poi.json"):
        t = x["tags"]
        loai = loai_poi(t)
        if not loai:
            continue
        lng, lat = toa_do(x)
        if not trong(lng, lat):
            ngoai += 1
            continue
        props = {
            "id": len(features) + 1,
            "ten": t.get("name") or t.get("name:vi") or t.get("name:en"),
            "loai": loai, "dia_chi": dia_chi(t), "nguon": f"OpenStreetMap {x['type']}/{x['id']}",
        }
        # Hạng sao chỉ ghi cho cơ sở lưu trú có thẻ stars (chỉ tiêu sức mua, backend/sql/views.sql)
        if loai == "luu_tru" and (sao := so_sao(t)):
            props["sao"] = sao
        features.append(diem(lng, lat, props))
        dem[loai] += 1
    (OUT / "pois.geojson").write_text(fc(features), encoding="utf-8")
    print(f"POI: {len(features)} (ngoài ranh giới {ngoai}, thiếu tên {sum(not f['properties']['ten'] for f in features)})", dem)


# ---------- Công ty ----------

TEN_CTY = re.compile(
    r"(?<!\w)(công ty|công ti|cty|tnhh|cổ phần|tập đoàn|doanh nghiệp tư nhân|dntn|company|corporation|corp|jsc|co\W{0,3}ltd|ltd)(?!\w)", re.I)
OFFICE_BO = {"government", "diplomatic", "ngo", "association", "educational_institution", "religion", "political_party",
             "quango", "charity", "union", "foundation", "coworking"}
TIN_CAY_TEN, TIN_CAY_NHOM = 0.3, 0.6  # điểm có tên công ty rõ ràng thì chấp nhận độ tin cậy thấp hơn

# Phân loại của nguồn -> nhóm ngành. Khóa là phân loại Overture (taxonomy.primary, basic_category) hoặc giá trị
# thẻ office/craft/industrial của OSM. Điểm Overture có phân loại ở đây (độ tin cậy >= TIN_CAY_NHOM) được nhận là
# doanh nghiệp dù tên không có "công ty"; phân loại bán lẻ, ăn uống, dịch vụ cá nhân không có trong bảng nên
# chỉ được nhận khi tên có loại hình công ty.
PHAN_LOAI_DN = {
    "xay_dung_bds": (
        "building_or_construction_service contractor architectural_designer engineering_service home_developer "
        "real_estate_agent real_estate_investment commercial_real_estate property_management masonry_concrete "
        "interior_design construction_company architect estate_agent"),
    "cong_nghe": (
        "information_technology_company software_development computer_hardware_company telecommunications_company "
        "web_designer b2b_science_and_technology_service it_service_and_computer_repair it telecommunication"),
    "du_lich_van_tai": (
        "tour_operator travel_company travel_agent sightseeing_tour_agency freight_and_cargo_service shipping_center "
        "airline ferry_boat_company car_rental_service truck_rental_service taxi_service logistics moving_company"),
    "tai_chinh_phap_ly": (
        "insurance_agency financial_advising accountant bookkeeper attorney_or_law_firm legal_service notary_public "
        "appraisal_service investing broker lawyer insurance financial tax_advisor notary"),
    "san_xuat": (
        "manufacturer industrial_company chemical_plant metal_fabricator machine_shop pharmaceutical_company "
        "biotechnology_company plastics_company bottled_water_company energy_company clothing_company tobacco_company "
        "b2b_energy_and_utility_service commercial_industrial agricultural_cooperative auto_manufacturer factory "
        "brewery winery"),
    "thuong_mai": (
        "supplier_or_distributor hotel_supply_service b2b_surgical_appliances_and_supplies wholesale"),
    "dich_vu_dn": (
        "advertising_agency marketing_agency b2b_advertising_and_marketing_service internet_marketing_service "
        "social_media_agency employment_agency business_consulting b2b_business_management_service media_news_company "
        "broadcasting_media_production b2b_water_treatment_service b2b_environmental_service "
        "environmental_or_ecological_service janitorial_service sign_making fire_protection_service elevator_service "
        "consulting advertising_agency"),
}
NHOM_PHAN_LOAI = {pl: nhom for nhom, ds in PHAN_LOAI_DN.items() for pl in ds.split()}


def nhom_theo_phan_loai(pl: str | None) -> str | None:
    if not pl:
        return None
    if pl in NHOM_PHAN_LOAI:
        return NHOM_PHAN_LOAI[pl]
    if pl.endswith("_manufacturer"):
        return "san_xuat"
    if pl.endswith(("_supplier", "_distributor", "_wholesaler")):
        return "thuong_mai"
    return None


# Nhóm ngành suy từ tên (đã bỏ dấu); khớp dòng đầu tiên. Tên nói rõ ngành thì tin tên trước phân loại của nguồn.
NHOM_CTY = [
    # Tài chính đứng đầu để "Ngân hàng ... Công nghệ số" không bị xếp vào công nghệ. Không dùng "thue":
    # bỏ dấu thì "thuế" và "thuê" (cho thuê) trùng nhau.
    ("tai_chinh_phap_ly", r"tai chinh|bao hiem|chung khoan|\bluat\b|ke toan|kiem toan|tham dinh gia|cong chung|insurance|financ|legal|\blaw\b|lawyer|accounting|audit|\bbank\b|ngan hang|\btax\b"),
    ("xay_dung_bds", r"xay dung|xay lap|bat dong san|dia oc|nha dat|chong tham|co dien|dien lanh|dien nuoc|decor|kien truc|noi that|thiet ke nha|nha thep|construction|real estate|architect|\bland\b|\bbds\b|property|realty|interior"),
    ("cong_nghe", r"cong nghe|phan mem|software|tin hoc|vien thong|\bit\b|technolog|telecom|digital|dien tu|electronics|may tinh|\btech\b|solutions?\b|\bsoft\b"),
    ("du_lich_van_tai", r"du lich|travel|lu hanh|\btour|van tai|van chuyen|logistic|transport|taxi|hang khong|airline|shipping|giao nhan|chuyen phat|express|khach san|hotel|resort|dai ly ve"),
    ("san_xuat", r"(?:cong ty|cty|tnhh)(?: co phan)? may\b|cong nghiep|san xuat|cao su|dieu khac|da my nghe|\btheu|\bin bao|dien luc|nang luong|solar|energy|wood|brewing|che bien|nha may|xi nghiep|xuong|co khi|\bdet\b|may mac|thep|nhua|\bgo\b|giay|thuy san|nong san|thuc pham|duoc pham|bao bi|\bin an\b|\bbia\b|nuoc khoang|gach|xi mang|be tong|manufactur|industr|factory|garment|textile|seafood|food\b"),
    ("thuong_mai", r"thuong mai|xuat nhap khau|\bxnk\b|trading|phan phoi|\btm\b|supplier|distribut|import|export|vat lieu|vlxd|thiet bi|vat tu|kinh doanh|sieu thi|\bstore\b|\bshop\b|mart\b"),
    ("dich_vu_dn", r"quang cao|truyen thong|marketing|media|su kien|\bevent|tu van|consult|nhan su|tuyen dung|moi truong|xu ly nuoc|ve sinh|bao ve|an ninh|advertis|agency"),
]
# Không suy được từ tên và phân loại nguồn: xếp theo nhánh lớn của phân loại Overture (taxonomy.hierarchy[0])
NHOM_NHANH = {"shopping": "thuong_mai", "lodging": "du_lich_van_tai", "travel_and_transportation": "du_lich_van_tai"}


def nhom_cty(ten: str, phan_loai: str | None, nhanh: str | None = None) -> str:
    s = khong_dau(ten)
    return (next((ma for ma, mau in NHOM_CTY if re.search(mau, s)), None)
            or nhom_theo_phan_loai(phan_loai) or NHOM_NHANH.get(nhanh) or "khac")


def ung_vien_osm() -> list[tuple]:
    if not (RAW / "osm_poi.json").exists():
        # Máy không tải được Overpass: giữ nguyên các điểm OSM của bản trước (không có thẻ gốc, xếp ngành theo tên)
        cu = json.loads((OUT / "companies_danang.geojson").read_text(encoding="utf-8"))["features"]
        ds = [(*f["geometry"]["coordinates"], f["properties"]["ten"], None, None, f["properties"]["dia_chi"],
               "OpenStreetMap", f["properties"]["ma_goc"], None)
              for f in cu if f["properties"]["nguon"] == "OpenStreetMap"]
        print(f"Chưa có osm_poi.json: dùng lại {len(ds)} công ty OSM của bản trước")
        return ds
    ds = []
    for x in doc("osm_poi.json"):
        t = x["tags"]
        ten = t.get("name")
        if not ten:
            continue
        van_phong = t.get("office") and t["office"] not in OFFICE_BO
        if van_phong or t.get("man_made") == "works" or t.get("industrial") == "factory" or TEN_CTY.search(ten):
            pl = t.get("office") or t.get("craft") or t.get("shop") or t.get("industrial") or t.get("man_made")
            ds.append((*toa_do(x), ten, pl, None, dia_chi(t), "OpenStreetMap", f"{x['type']}/{x['id']}", None))
    return ds


def ung_vien_overture() -> list[tuple]:
    ds = []
    ov = doc("overture.json")
    ov.sort(key=lambda r: -(r["tin_cay"] or 0))  # trùng thì giữ bản đáng tin hơn
    for r in ov:
        ten, tc = " ".join((r["ten"] or "").split()), r["tin_cay"] or 0
        if not ten:
            continue
        pl = r.get("phan_loai") or r["nhom"]
        theo_pl = nhom_theo_phan_loai(pl) or nhom_theo_phan_loai(r["nhom"])
        if (TEN_CTY.search(ten) and tc >= TIN_CAY_TEN) or (theo_pl and tc >= TIN_CAY_NHOM):
            nhanh = (r.get("phan_loai_cha") or [None])[0]
            ds.append((r["lng"], r["lat"], ten, pl if nhom_theo_phan_loai(pl) else r["nhom"], nhanh, r["dia_chi"],
                       f"Overture Maps {r['ban']} ({r['bo_du_lieu']})", r["id"], round(tc, 2)))
    return ds


def cong_ty(trong) -> None:
    ung_vien = ung_vien_osm() + ung_vien_overture()
    features, dem, theo_ten, trung, ngoai = [], Counter(), defaultdict(list), 0, 0
    for lng, lat, ten, pl, nhanh, dc, nguon, ma_goc, tc in ung_vien:
        if not trong(lng, lat):
            ngoai += 1
            continue
        khoa = khong_dau(ten)
        # Trùng: cùng tên (bỏ dấu) trong bán kính 300 m
        if any(hypot((lng - a) * 111320 * cos(radians(lat)), (lat - b) * 110570) < 300 for a, b in theo_ten[khoa]):
            trung += 1
            continue
        theo_ten[khoa].append((lng, lat))
        nhom = nhom_cty(ten, pl, nhanh)
        features.append(diem(lng, lat, {
            "id": len(features) + 1, "ten": ten, "nhom": nhom, "dia_chi": dc,
            "nguon": nguon, "ma_goc": ma_goc, "tin_cay": tc,
        }))
        dem[nguon.split(" (")[0], nhom] += 1
    (OUT / "companies_danang.geojson").write_text(fc(features), encoding="utf-8")
    print(f"Công ty: {len(features)} (bỏ trùng {trung}, ngoài ranh giới {ngoai})", sorted(dem.items()))
    print("Theo nhóm:", Counter(f["properties"]["nhom"] for f in features).most_common())


# ---------- Đường ----------

TRUC_CHINH = {"motorway", "trunk", "primary", "secondary"}
DUONG_PHO = {"tertiary", "unclassified", "residential", "living_street", "road", "pedestrian"}
NGO_HEM = {"service", "track", "path", "footway", "steps", "cycleway"}
# Người Đà Nẵng gọi ngõ là "kiệt"; K123/4 là cách viết tắt của kiệt 123/4
TEN_NGO = re.compile(r"^(kiệt|hẻm|ngõ|ngách|k\s?\d+)", re.I)


def duong() -> None:
    features, dem, da_co = [], Counter(), set()
    for x in doc("osm_duong.json"):
        t = x["tags"]
        loai = t["highway"].removesuffix("_link")
        ten = t.get("name")
        if loai in TRUC_CHINH:
            nhom = "truc_chinh"
        elif loai in DUONG_PHO:
            nhom = "ngo_hem" if ten and TEN_NGO.match(ten) else "duong_pho"
        elif loai in NGO_HEM:
            nhom = "ngo_hem"
        else:
            continue  # đang thi công, dự kiến, đường đua...
        toa = [[round(p["lon"], 6), round(p["lat"], 6)] for p in x["geometry"] if p]
        if len(toa) < 2 or x["id"] in da_co:
            continue
        da_co.add(x["id"])
        dem[nhom] += 1
        features.append({
            "type": "Feature", "geometry": {"type": "LineString", "coordinates": toa},
            "properties": {"id": x["id"], "ten": ten, "loai": loai, "nhom": nhom},
        })
    out = OUT / "roads_danang.geojson.gz"
    out.write_bytes(gzip.compress(fc(features).encode("utf-8"), 9, mtime=0))
    print(f"Đường: {len(features)} đoạn, {out.stat().st_size / 1e6:.1f} MB", dem)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    wards = xa_phuong()
    dan_so(wards)
    trong = ThuocXa(wards)
    if (RAW / "osm_poi.json").exists():
        poi(trong)
    else:
        print("Chưa có osm_poi.json, giữ nguyên lớp POI")
    cong_ty(trong)
    if (RAW / "osm_duong.json").exists():
        duong()
    else:
        print("Chưa có osm_duong.json, bỏ qua lớp đường")
