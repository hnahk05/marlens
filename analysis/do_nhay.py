"""Tái lập báo cáo độ nhạy MPI GĐ3: python -m analysis.do_nhay --help."""

import argparse
import json
import random
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
if __name__ == "__main__":
    sys.path.insert(0, str(ROOT / "backend"))

from app.mpi import indicators
from app.mpi.mpi import CHIEU as CHIEU_DAY_DU
from app.mpi.mpi import tinh_mpi

# Báo cáo GĐ3 dùng 5 chỉ tiêu và trọng số Mỹ phẩm của lúc đó. GĐ6 thêm suc_mua, so_diem_tham_quan
# và đổi trọng số mặc định trong nganh.json, nên giữ cố định ở đây để báo cáo cũ tái lập được.
CHIEU = {
    key: CHIEU_DAY_DU[key]
    for key in ("dan_so", "mat_do", "so_diem_ban", "khoang_cach_buu_cuc", "so_doi_thu")
}
TRONG_SO_MY_PHAM_GD3 = dict(zip(CHIEU, (0.25, 0.25, 0.15, 0.20, 0.15)))


MA_TINH = "01"
NGANH = "my_pham"


def _cau_hinh_nganh():
    catalog_path = ROOT / "backend/app/mpi/nganh.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    return next(item for item in catalog if item["ma_nganh"] == NGANH)


def kich_ban(config):
    return {
        "Mặc định Mỹ phẩm": TRONG_SO_MY_PHAM_GD3,
        "Ưu tiên dân cư": dict(zip(CHIEU, (0.40, 0.35, 0.10, 0.10, 0.05))),
        "Ưu tiên bưu cục": dict(zip(CHIEU, (0.15, 0.15, 0.10, 0.50, 0.10))),
    }


def top_10(rows):
    eligible = (row for row in rows if row["hang"] is not None and row["mpi"] is not None)
    # Nếu đồng hạng đúng ở ranh giới, lấy đúng 10 và dùng mã xã để phân xử nhất quán.
    return sorted(eligible, key=lambda row: (row["hang"], row["ma"]))[:10]


def so_khu_vuc_trung(reference, alternative):
    if not reference or not alternative:
        return None
    return len({r["ma"] for r in reference} & {r["ma"] for r in alternative})


def doc_du_lieu_gd2():
    path = ROOT / "analysis/ket_qua_gd2.csv"
    frame = pd.read_csv(path, encoding="utf-8-sig", dtype={"ma_tinh": str, "ma_xa": str, "ky": str})
    return frame.loc[frame["ma_tinh"] == MA_TINH, ["ma_xa", "ten", "dan_so", "mat_do"]].sort_values("ma_xa")


def _xep_hang(frame, weights):
    ranked = tinh_mpi(frame, weights, CHIEU)
    return [
        {"ma": row.ma_xa, "ten": row.ten, "hang": None if pd.isna(row.hang) else int(row.hang),
         "mpi": None if pd.isna(row.mpi) else float(row.mpi)}
        for row in ranked.itertuples(index=False)
    ]


def _mo_phong_poi(frame):
    # Mô phỏng cố định để kiểm tra quy trình, không suy diễn POI cho một phường thật.
    rng = random.Random(20261203)
    n = len(frame)
    return frame.assign(
        ma_xa=[f"MP{i:03d}" for i in range(1, n + 1)],
        ten=[f"Vùng mô phỏng {i:03d}" for i in range(1, n + 1)],
        so_diem_ban=[rng.randint(0, 30) for _ in range(n)],
        khoang_cach_buu_cuc=[rng.randint(2, 80) / 10 for _ in range(n)],
        so_doi_thu=[rng.randint(0, 20) for _ in range(n)],
    )


def _bang(weights, results):
    reference = top_10(next(iter(results.values())))
    lines = [
        "| Kịch bản | Trọng số (%) | Có điểm MPI / tổng số | Số vùng trong top 10 | Trùng top 10 mặc định |",
        "|---|---|---:|---:|---:|",
    ]
    for scenario, rows in results.items():
        top = top_10(rows)
        overlap = so_khu_vuc_trung(reference, top)
        share = " / ".join(f"{weights[scenario][key] * 100:g}" for key in CHIEU)
        eligible = sum(row["mpi"] is not None and row["hang"] is not None for row in rows)
        count = "—" if overlap is None else str(overlap)
        lines.append(f"| {scenario} | {share} | {eligible}/{len(rows)} | {len(top)} | {count} |")
    return "\n".join(lines)


def _thay_doi(results):
    reference = top_10(next(iter(results.values())))
    if not reference:
        return "Không có top 10 mặc định để so sánh."
    reference_ids = {row["ma"] for row in reference}
    lines = []
    for scenario, rows in list(results.items())[1:]:
        top = top_10(rows)
        if not top:
            lines.append(f"- **{scenario}:** Không có khu vực đủ dữ liệu để so sánh.")
            continue
        top_ids = {row["ma"] for row in top}
        entered = [f'{r["ten"]} (hạng {r["hang"]})' for r in top if r["ma"] not in reference_ids]
        left = [f'{r["ten"]} (hạng cũ {r["hang"]})' for r in reference if r["ma"] not in top_ids]
        lines.append(f"- **{scenario}:** Vào nhóm: {', '.join(entered) or 'không có'}. "
                     f"Rời nhóm: {', '.join(left) or 'không có'}.")
    return "\n".join(lines)


DAU_BAO_CAO = """# Độ nhạy của MPI — Giai đoạn 3

**Kịch bản:** Shop mỹ phẩm online khảo sát nơi mở điểm giao nhận ở Hà Nội (`01`). So sánh ba bộ trọng số trên cùng một tập địa bàn, không đổi chỉ tiêu hoặc dữ liệu giữa các lần tính. Thứ tự trọng số: **dân số / mật độ / điểm bán / bưu cục / đối thủ**.

**Cách đọc:** Top 10 gồm tối đa 10 địa bàn có MPI, sắp theo hạng; dùng mã xã để chọn đủ 10 nếu đồng hạng ở ranh giới. Số trùng là số mã xuất hiện trong cả hai nhóm, không yêu cầu giữ nguyên vị trí. `—` nghĩa là không có đủ kết quả để so sánh, khác với `0` vùng trùng.
"""


def bao_cao_ngoai_tuyen(frame):
    weights = kich_ban(_cau_hinh_nganh())
    observed = {name: _xep_hang(frame, w) for name, w in weights.items()}
    simulated = _mo_phong_poi(frame)
    examples = {name: _xep_hang(simulated, w) for name, w in weights.items()}
    return f"""{DAU_BAO_CAO}
## Chế độ ngoại tuyến: chỉ đọc dân số và mật độ

Nguồn: [CSV GĐ2](ket_qua_gd2.csv), số liệu 2025 của TV1. Chế độ này không kết nối PostGIS và chủ động không đọc `so_diem_ban`, `khoang_cach_buu_cuc`, `so_doi_thu`. Cả ba kịch bản đều dùng các chỉ tiêu đó với trọng số dương, nên không khu vực nào có điểm MPI. Không thay dữ liệu thiếu bằng 0 hoặc tự bỏ các chỉ tiêu này.

{_bang(weights, observed)}

## Mô phỏng để kiểm tra cách đếm top 10

Giữ phân bố dân số và mật độ của CSV GĐ2, thay tên và mã địa bàn, rồi gán **ba chỉ tiêu POI mô phỏng** dùng seed `20261203`. Không dùng bảng này để nhận định về POI hay vị trí kinh doanh thực tế ở Hà Nội.

{_bang(weights, examples)}

{_thay_doi(examples)}

## Chạy với CSDL đã nạp POI

Tại gốc repo, với `app.db.get_conn()` đã cấu hình, dữ liệu đã nạp và hai view `chi_tieu_xa`, `poi_dem` đã có:

```text
python -m analysis.do_nhay --database
```

Lệnh in kết quả từ CSDL ra màn hình. Xem [báo cáo trên dữ liệu thật](do_nhay.md) để đối chiếu lần chạy đã bàn giao.
"""


def bao_cao_csdl():
    config = _cau_hinh_nganh()
    weights = kich_ban(config)
    columns = {key for w in weights.values() for key, value in w.items() if value > 0}
    frame = indicators.lay_chi_tieu_xa(MA_TINH, loai_doi_thu=config["loai_doi_thu"], chi_tieu=columns)
    results = {name: _xep_hang(frame, w) for name, w in weights.items()}
    return f"""{DAU_BAO_CAO}
## Kết quả từ CSDL TV2

{_bang(weights, results)}

{_thay_doi(results)}
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--database", action="store_true", help="Đọc từ PostGIS thay vì tệp GĐ2")
    args = parser.parse_args()
    report = bao_cao_csdl() if args.database else bao_cao_ngoai_tuyen(doc_du_lieu_gd2())
    sys.stdout.write(report)


if __name__ == "__main__":
    main()
