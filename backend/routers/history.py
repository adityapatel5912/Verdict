# VERDICT Nano — Decision History router. GET /history/list, GET /history/{id},
# POST /history/save, DELETE /history/{id}.
from fastapi import APIRouter, HTTPException

from ..services import history_service

router = APIRouter(prefix="/history", tags=["history"])


@router.get("/list")
def history_list(decision_id: str | None = None):
    return history_service.list_history(decision_id)


@router.get("/{hid}")
def history_get(hid: str):
    row = history_service.get_history(hid)
    if row is None:
        raise HTTPException(404, "history entry not found")
    return row


@router.post("/save")
def history_save(decision_id: str, title: str | None = None):
    try:
        return history_service.save_history(decision_id, title=title, auto=False)
    except ValueError as e:
        raise HTTPException(404, str(e))


@router.delete("/{hid}")
def history_delete(hid: str):
    history_service.delete_history(hid)
    return {"deleted": hid}
