# VERDICT — Decision Classifier Router
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from ..services import classifier_service

router = APIRouter(tags=["classifier"])


class ClassifyBody(BaseModel):
    decision_id: str


@router.post("/classify-decision")
async def classify_decision_post(body: ClassifyBody):
    try:
        return await classifier_service.classify_decision(body.decision_id)
    except ValueError as e:
        raise HTTPException(404, str(e))
    except Exception as e:
        raise HTTPException(500, f"Classification failed: {e}")


@router.get("/decisions/{did}/classify")
async def classify_decision_get(did: str):
    try:
        return await classifier_service.classify_decision(did)
    except ValueError as e:
        raise HTTPException(404, str(e))
    except Exception as e:
        raise HTTPException(500, f"Classification failed: {e}")
