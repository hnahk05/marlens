import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import (  # thêm router mới vào đây
    compare,
    geo,
    mpi,
    pois,
    provinces,
    search,
    sources,
    statistics,
)

app = FastAPI(title="MarLens API")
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
app.include_router(sources.router, prefix="/api")
app.include_router(mpi.router, prefix="/api")
app.include_router(compare.router, prefix="/api")
