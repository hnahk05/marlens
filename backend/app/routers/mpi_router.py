from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from app.mpi import mpi
from app.mpi.nganh import danh_muc

router = APIRouter(tags=["MPI & Ngành"])


class MpiRequest(BaseModel):
    ma_tinh: str
    nganh: str
    trong_so: dict[str, float] | None = None


@router.get("/nganh")
def list_nganh():
    """Danh mục 6 ngành kèm trọng số mặc định."""
    return danh_muc()


@router.post("/mpi")
def xep_hang_mpi(req: MpiRequest):
    """Xếp hạng xã/phường theo MPI. Trả trọng số đã chuẩn hóa và bảng xếp hạng."""
    try:
        return mpi.tinh_mpi_theo_nganh(req.ma_tinh, req.nganh, req.trong_so)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e
