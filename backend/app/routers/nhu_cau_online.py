"""Nhu cầu khách hàng trên mạng, viết cho nhà đầu tư: chỉ xem, không phải nhập file.

- GET /nhu-cau-online: số liệu thị trường online cả nước theo ngành, tổng hợp tay từ báo cáo
  công khai, mỗi con số kèm nguồn (thi_truong_online.json).
- GET /nhu-cau-online/cua-hang: số cửa hàng cùng ngành đếm được trong dữ liệu điểm bán (POI)
  của MarLens, toàn tỉnh và từng xã/phường, kèm dân số để tính số dân mỗi cửa hàng.
- GET /nhu-cau-online/xu-huong: chỉ số Google Trends (0–100) đọc nguyên từ các file CSV nhóm đã
  tải từ trang Google Trends và đặt trong thi_truong/google_trends/. Chưa có file thì trả rỗng.
"""

import csv
import io
import json
import re
from datetime import date, datetime, timedelta
from functools import cache
from pathlib import Path

from fastapi import APIRouter, HTTPException, Query

from app.db import get_conn
from app.routers.mpi import doc_nganh
from app.routers.provinces import tinh_ton_tai

router = APIRouter(tags=["Nhu cầu khách hàng trên mạng"])

THU_MUC = Path(__file__).resolve().parent.parent / "thi_truong"
DU_LIEU = THU_MUC / "thi_truong_online.json"
THU_MUC_TRENDS = THU_MUC / "google_trends"
FILE_SO_SANH = "so_sanh_nganh"


@cache
def _doc() -> dict:
    return json.loads(DU_LIEU.read_text(encoding="utf-8"))


def _ten_nganh() -> dict[str, str]:
    return {n["ma_nganh"]: n["ten"] for n in doc_nganh()}


@router.get("/nhu-cau-online")
def nhu_cau_online():
    """Quy mô, tăng trưởng, sàn dẫn đầu và tỉ lệ người mua online theo 7 ngành của MPI, kèm nguồn."""
    d = _doc()
    ten = _ten_nganh()
    return {**d, "nganh": [{**n, "ten": ten.get(n["ma_nganh"], n["ma_nganh"])} for n in d["nganh"]]}


SQL_CUA_HANG = """
SELECT x.ma_xa, x.ten, x.dan_so, COALESCE(SUM(p.so_luong), 0)::int AS so_cua_hang
FROM xa_phuong AS x
LEFT JOIN poi_dem AS p ON p.ma_xa = x.ma_xa AND p.loai = ANY(%(loai)s)
WHERE x.ma_tinh = %(ma_tinh)s
GROUP BY x.ma_xa, x.ten, x.dan_so
ORDER BY x.ma_xa"""


@router.get("/nhu-cau-online/cua-hang")
def cua_hang(ma_tinh: str = Query("48", pattern=r"^\d{2}$")):
    """Số cửa hàng mỗi ngành (loại POI đối thủ trong app/mpi/nganh.json) theo xã/phường.

    Chỉ đếm điểm có trong dữ liệu OSM và Overture đã nạp, nên thấp hơn số cửa hàng thật.
    `theo_xa` là [ma_xa, ten, dan_so, [số cửa hàng theo thứ tự `nganh`]] cho gọn.
    """
    nganh = doc_nganh()
    with get_conn() as conn:
        if not tinh_ton_tai(conn, ma_tinh):
            raise HTTPException(404, f"Chưa có dữ liệu tỉnh {ma_tinh}")
        xa: dict[str, list] = {}
        for i, n in enumerate(nganh):
            rows = conn.execute(
                SQL_CUA_HANG, {"loai": n.get("loai_doi_thu") or [], "ma_tinh": ma_tinh}
            ).fetchall()
            for r in rows:
                dong = xa.setdefault(r["ma_xa"], [r["ma_xa"], r["ten"], r["dan_so"], [0] * len(nganh)])
                dong[3][i] = r["so_cua_hang"]
    theo_xa = list(xa.values())
    return {
        "ma_tinh": ma_tinh,
        "nguon": "Điểm bán OpenStreetMap và Overture Maps đã nạp vào MarLens (xem màn Nguồn dữ liệu)",
        "nganh": [
            {
                "ma_nganh": n["ma_nganh"],
                "ten": n["ten"],
                "loai_poi": n.get("loai_doi_thu") or [],
                "so_cua_hang": sum(r[3][i] for r in theo_xa),
            }
            for i, n in enumerate(nganh)
        ],
        "dan_so": sum(r[2] or 0 for r in theo_xa),
        "theo_xa": theo_xa,
    }


# ---------------------------------------------------------------- Google Trends

_KHU_VUC = re.compile(r":\s*\(([^)]*)\)\s*$")
_NGAY = re.compile(r"^(\d{4})-(\d{2})(?:-(\d{2}))?")


def _so(s: str):
    """Ô số của Google Trends: số 0–100, "<1" (dưới 1, ghi là 0) hoặc trống (None)."""
    t = (s or "").strip()
    if not t:
        return None
    if t.replace(" ", "") == "<1":
        return 0
    try:
        return float(t.replace(",", "."))
    except ValueError:
        return None


def _ngay(s: str) -> date | None:
    t = (s or "").strip()
    m = _NGAY.match(t)
    if m:
        return date(int(m[1]), int(m[2]), int(m[3] or 1))
    for fmt in ("%b %d, %Y", "%d/%m/%Y", "%m/%d/%Y"):
        try:
            return datetime.strptime(t, fmt).date()
        except ValueError:
            pass
    return None


def doc_file_trends(text: str) -> dict:
    """Đọc file CSV "Mức độ quan tâm theo thời gian" tải từ Google Trends.

    Đầu file có thể có dòng "Danh mục: ..." và dòng trống; dòng tiêu đề kiểu
    "Tuần,mỹ phẩm: (Đà Nẵng)". Giữ nguyên chỉ số 0–100; "<1" ghi là 0.
    """
    text = text.lstrip("\ufeff")
    first = next((ln for ln in text.splitlines() if ln.strip()), "")
    delim = ";" if first.count(";") > first.count(",") else ","
    rows = [r for r in csv.reader(io.StringIO(text), delimiter=delim) if any(c.strip() for c in r)]
    header_at = next(
        (i for i, r in enumerate(rows[:-1])
         if len(r) >= 2 and _ngay(rows[i + 1][0]) and len(rows[i + 1]) == len(r)),
        None,
    )
    if header_at is None:
        raise ValueError("không thấy bảng 'Mức độ quan tâm theo thời gian'")
    header = rows[header_at]
    tu_khoa, khu_vuc = [], set()
    for h in header[1:]:
        m = _KHU_VUC.search(h)
        if m:
            khu_vuc.add(m[1].strip())
        tu_khoa.append(_KHU_VUC.sub("", h).strip() or h.strip())
    diem = []
    for r in rows[header_at + 1:]:
        d = _ngay(r[0])
        if d is None or len(r) != len(header):
            continue
        diem.append({"ngay": d.isoformat(), "gia_tri": [_so(c) for c in r[1:]]})
    diem.sort(key=lambda p: p["ngay"])
    return {"tu_khoa": tu_khoa, "khu_vuc": ", ".join(sorted(khu_vuc)) or None, "diem": diem}


def tom_tat_12_thang(tu_khoa: list[str], diem: list[dict]) -> list[dict]:
    """Trung bình 12 tháng gần nhất so với 12 tháng trước đó, cho từng từ khóa.

    Chỉ tính khi file phủ đủ 24 tháng; thay đổi (%) = (gần − trước) / trước × 100.
    """
    if not diem:
        return []
    ngay = [date.fromisoformat(p["ngay"]) for p in diem]
    moc = ngay[-1] - timedelta(days=365)
    moc_truoc = moc - timedelta(days=365)
    if ngay[0] > moc_truoc + timedelta(days=31):
        return []
    out = []
    for i, k in enumerate(tu_khoa):
        gan = [p["gia_tri"][i] for d, p in zip(ngay, diem) if d > moc and p["gia_tri"][i] is not None]
        truoc = [p["gia_tri"][i] for d, p in zip(ngay, diem)
                 if moc_truoc < d <= moc and p["gia_tri"][i] is not None]
        if not gan or not truoc:
            continue
        tb_gan, tb_truoc = sum(gan) / len(gan), sum(truoc) / len(truoc)
        out.append({
            "tu_khoa": k,
            "tb_12_thang_gan": round(tb_gan, 1),
            "tb_12_thang_truoc": round(tb_truoc, 1),
            "thay_doi_pct": round((tb_gan - tb_truoc) / tb_truoc * 100, 1) if tb_truoc else None,
        })
    return out


def doc_thu_muc_trends(thu_muc: Path) -> dict:
    """Đọc mọi file <ma_nganh>.csv (và so_sanh_nganh.csv) trong thư mục; file lỗi ghi vào `loi`."""
    ten = _ten_nganh()
    thong_tin = {}
    if (thu_muc / "nguon.json").is_file():
        thong_tin = json.loads((thu_muc / "nguon.json").read_text(encoding="utf-8"))
    bo, loi, so_sanh = [], [], None
    for f in sorted(thu_muc.glob("*.csv")) if thu_muc.is_dir() else []:
        ma = f.stem
        if ma not in ten and ma != FILE_SO_SANH:
            loi.append(f"{f.name}: tên file không khớp mã ngành nào")
            continue
        try:
            d = doc_file_trends(f.read_text(encoding="utf-8-sig"))
        except (ValueError, UnicodeDecodeError) as e:
            loi.append(f"{f.name}: {e}")
            continue
        if not d["diem"]:
            loi.append(f"{f.name}: không có dòng số liệu nào")
            continue
        d = {**d, "file": f.name, "tu_ngay": d["diem"][0]["ngay"], "den_ngay": d["diem"][-1]["ngay"],
             "tom_tat": tom_tat_12_thang(d["tu_khoa"], d["diem"])}
        if ma == FILE_SO_SANH:
            so_sanh = d
        else:
            bo.append({"ma_nganh": ma, "ten": ten[ma], **d})
    thu_tu = list(ten)
    bo.sort(key=lambda x: thu_tu.index(x["ma_nganh"]))
    return {
        "co_du_lieu": bool(bo or so_sanh),
        "nguon": "Google Trends (trends.google.com), mức độ quan tâm theo thời gian",
        "ngay_tai": thong_tin.get("ngay_tai"),
        "nganh": bo,
        "so_sanh_nganh": so_sanh,
        "loi": loi,
    }


@router.get("/nhu-cau-online/xu-huong")
def xu_huong():
    """Chỉ số Google Trends theo ngành, đọc từ thi_truong/google_trends/<ma_nganh>.csv."""
    return doc_thu_muc_trends(THU_MUC_TRENDS)
