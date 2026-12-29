import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.routers import (  # thêm router mới vào đây
    bao_cao,
    companies,
    compare,
    doanh_nghiep,
    geo,
    mpi,
    nhu_cau_online,
    pois,
    provinces,
    search,
    sources,
    statistics,
    tai_khoan,
    thi_truong,
    tiles,
    vung_phuc_vu,
)

app = FastAPI(title="MarLens API")
app.add_middleware(GZipMiddleware, minimum_size=10_000, compresslevel=5)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173,http://localhost:4173").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok"}


app.include_router(provinces.router, prefix="/api")
app.include_router(geo.router, prefix="/api")
app.include_router(statistics.router, prefix="/api")
app.include_router(search.router, prefix="/api")
app.include_router(pois.router, prefix="/api")
app.include_router(companies.router, prefix="/api")
app.include_router(tiles.router, prefix="/api")
app.include_router(sources.router, prefix="/api")
app.include_router(mpi.router, prefix="/api")
app.include_router(compare.router, prefix="/api")
app.include_router(thi_truong.router, prefix="/api")
app.include_router(vung_phuc_vu.router, prefix="/api")
app.include_router(doanh_nghiep.router, prefix="/api")
app.include_router(tai_khoan.router, prefix="/api")
app.include_router(bao_cao.router, prefix="/api")
app.include_router(nhu_cau_online.router, prefix="/api")
