"""Nhu cầu khách hàng trên mạng: số liệu theo ngành có nguồn, file mẫu đơn hàng."""

import csv
import io


def test_moi_nganh_mpi_co_so_lieu_va_nguon(client):
    d = client.get("/api/nhu-cau-online").json()
    ma_mpi = {n["ma_nganh"] for n in client.get("/api/nganh").json()}
    assert {n["ma_nganh"] for n in d["nganh"]} == ma_mpi
    for n in d["nganh"]:
        assert n["ten"] and n["chi_so"] and n["nhan_xet"]
        for c in n["chi_so"]:
            assert c["nguon"] in d["nguon"]
            assert ("gia_tri" in c) != ("gia_tri_chu" in c)
    for c in d["toan_thi_truong"]:
        assert c["nguon"] in d["nguon"]
    for s in d["nguon"].values():
        assert s["url"].startswith("https://")


def test_mau_don_hang(poi_client):
    r = poi_client.get("/api/nhu-cau-online/mau-don-hang.csv")
    assert r.status_code == 200
    rows = list(csv.reader(io.StringIO(r.content.decode("utf-8-sig"))))
    assert rows[0] == ["ma_xa", "ten_xa", "so_don", "doanh_thu"]
    assert len(rows) - 1 == 94
    # Không điền sẵn số liệu
    assert all(r[2] == "" and r[3] == "" for r in rows[1:])
