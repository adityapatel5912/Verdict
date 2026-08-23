# VERDICT Nano — Sensitivity Heatmap. 20x20 grid via calculate_solar() Python, cached 5 min.
# 400 cells < 2s. No LLM anywhere in this path.
import time as time_mod

from fastapi import APIRouter
from pydantic import BaseModel

from .. import state as state_svc
from ..engine import decision_model as dm

router = APIRouter(prefix="/heatmap", tags=["heatmap"])

_cache: dict = {}
CACHE_TTL = 300  # 5 minutes


class HeatmapBody(BaseModel):
    x_var: str = "install_cost"
    x_range: list[float] = [20000, 60000, 20]
    y_var: str = "rate"
    y_range: list[float] = [0.08, 0.25, 20]
    fixed: dict[str, float] = {}


def _grid(decision_id: str, body: HeatmapBody) -> dict:
    inputs = state_svc.get_inputs(decision_id)
    fixed = {k: v for k, v in body.fixed.items() if k in dm.DEFAULT_INPUTS}
    x0, x1, xn = body.x_range[0], body.x_range[1], int(body.x_range[2])
    y0, y1, yn = body.y_range[0], body.y_range[1], int(body.y_range[2])
    cells = []
    threshold = []
    for yi in range(yn):
        y = y0 + (y1 - y0) * yi / max(yn - 1, 1)
        for xi in range(xn):
            x = x0 + (x1 - x0) * xi / max(xn - 1, 1)
            kw = dict(fixed)
            kw[body.x_var] = x
            kw[body.y_var] = y
            for missing in dm.DEFAULT_INPUTS:
                if missing not in kw and missing not in (body.x_var, body.y_var):
                    kw[missing] = inputs[missing]
            r = dm.calculate_solar(**kw)
            cells.append({"xi": xi, "yi": yi, "x": round(x, 4), "y": round(y, 4),
                          "payback": r["payback_years"], "npv": round(r["npv"], 0),
                          "decision": r["decision"]})
    # threshold line: for each row, boundary where YES flips to NO
    for yi in range(yn):
        row = [c for c in cells if c["yi"] == yi]
        for i in range(len(row) - 1):
            if row[i]["decision"] != row[i + 1]["decision"]:
                threshold.append({"yi": yi, "x": row[i + 1]["x"], "y": row[i + 1]["y"]})
                break
    return {"cells": cells, "threshold": threshold, "xn": xn, "yn": yn,
            "x_var": body.x_var, "y_var": body.y_var,
            "current": {"x": inputs.get(body.x_var), "y": inputs.get(body.y_var)},
            "engine": "Python calculate_decision() x400 — deterministic, reproducible"}


@router.post("/calculate")
def calculate(decision_id: str, body: HeatmapBody):
    key = f"{decision_id}:{body.x_var}{body.x_range}:{body.y_var}{body.y_range}:{sorted(body.fixed.items())}"
    hit = _cache.get(key)
    if hit and time_mod.time() - hit[0] < CACHE_TTL:
        return hit[1] | {"cached": True}
    result = _grid(decision_id, body)
    _cache[key] = (time_mod.time(), result)
    return result | {"cached": False}
